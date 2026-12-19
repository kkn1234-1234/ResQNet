param([string]$Operation,[switch]$NoBrowser,[switch]$TestInstance)
$ErrorActionPreference='Stop'
Set-Location (Split-Path $PSScriptRoot)
$root=(Get-Location).Path
$state=if ($TestInstance) {'.local/validation'} else {'.local/session'}
New-Item -ItemType Directory -Force -Path $state | Out-Null
$state=(Resolve-Path $state).Path
if(Test-Path 'C:\Program Files\Java\jdk-21\bin\java.exe'){$env:JAVA_HOME='C:\Program Files\Java\jdk-21'}
if($env:JAVA_HOME){$env:Path="$env:JAVA_HOME\bin;$env:Path"}
$py=if(Test-Path '.venv/Scripts/python.exe'){"$root\.venv\Scripts\python.exe"}else{(Get-Command python.exe).Source}
function Assert-ResQExit { if ($LASTEXITCODE -ne 0){throw "Command failed ($LASTEXITCODE). Check preceding diagnostics."} }
function Test-ResQPrerequisites {
 foreach($cmd in 'java.exe','node.exe','npm.cmd','mvn.cmd','python.exe'){Get-Command $cmd -ErrorAction Stop | Select-Object -ExpandProperty Source}
 java.exe -version
 node.exe --version
 python.exe --version
 mvn.cmd -v
 Assert-ResQExit
}
function Initialize-ResQNet {
 Test-ResQPrerequisites
 if(!(Test-Path '.venv/Scripts/python.exe')){python.exe -m venv .venv; Assert-ResQExit}
 & .venv/Scripts/python.exe -m pip install -r ai-service/requirements.txt
 Assert-ResQExit
 npm.cmd --prefix frontend ci --no-audit --no-fund
 Assert-ResQExit
 Build-ResQNet
}
function Build-ResQNet {
 mvn.cmd -B -f backend/pom.xml package -DskipTests
 Assert-ResQExit
 npm.cmd --prefix frontend run build
 Assert-ResQExit
}
function Stop-ResQNet {
 foreach($name in 'web','api','ai'){
 $file="$state\$name.json"
 if(Test-Path $file){
 $saved=Get-Content $file -Raw | ConvertFrom-Json
 $process=Get-Process -Id $saved.Id -ErrorAction SilentlyContinue
 if($process -and $process.StartTime.ToUniversalTime().Ticks.ToString() -eq $saved.Started -and ($process.Path -eq $saved.Path -or (!$saved.Path -and $process.ProcessName -eq @{api="java";web="node";ai="python"}[$name]))){
 if($name -eq 'ai'){
 Get-CimInstance Win32_Process -Filter "ParentProcessId=$($process.Id)" | Where-Object {$_.Name -eq 'python.exe' -and $_.CommandLine -like '*uvicorn main:app*8044*'} | ForEach-Object {Stop-Process -Id $_.ProcessId}
 }
 if(!$process.HasExited){Stop-Process -Id $process.Id}
 Wait-Process -Id $process.Id -Timeout 15 -ErrorAction SilentlyContinue
 }
 Remove-Item -LiteralPath $file
 }}
}
function Start-ResQProcess($name,$exe,$params,$dir,$health){
 $file="$state\$name.json"
 $p=Start-Process -FilePath $exe -ArgumentList $params -WorkingDirectory $dir -WindowStyle Hidden -PassThru -RedirectStandardOutput "$state\$name.log" -RedirectStandardError "$state\$name.err"
 @{Id=$p.Id;Started=$p.StartTime.ToUniversalTime().Ticks.ToString();Path=$exe} | ConvertTo-Json | Set-Content $file
 for($i=0;$i -lt 100;$i++){
 if($p.HasExited){break}
 try{$r=Invoke-WebRequest -Uri $health -UseBasicParsing -TimeoutSec 3;if($r.StatusCode -eq 200){Write-Host "$name ready at $health";return}}catch{}
 Start-Sleep -Seconds 1
 }
 Get-Content "$state\$name.log","$state\$name.err" -Tail 12
 throw "$name startup failed. See $state"
}
function Start-ResQNet {
 if(!(Test-Path 'backend/target/resqnet-1.0.0.jar') -or !(Test-Path 'frontend/dist/sw.js') -or !(Test-Path 'frontend/node_modules/vite/bin/vite.js')){Initialize-ResQNet}
 $python=if(Test-Path '.venv/Scripts/python.exe'){"$root\.venv\Scripts\python.exe"}else{(Get-Command python.exe).Source}
 foreach($port in 8043,8044,5174){$probe=New-Object Net.Sockets.TcpClient;try{if($probe.ConnectAsync('127.0.0.1',$port).Wait(300) -and $probe.Connected){throw "Port $port occupied. Stop the previous instance first."}}catch [System.AggregateException]{}finally{$probe.Dispose()}}
 if($TestInstance){$env:DB_URL='jdbc:h2:file:./.local/validation/check;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DEFAULT_NULL_ORDERING=HIGH';$env:DEMO='true'}
 if($env:PORT -and $env:PORT -ne '8043'){throw 'Use PORT 8043 with this launcher.'}
 $env:BIND='127.0.0.1'
 try{
 Start-ResQProcess 'ai' $python '-m uvicorn main:app --host 127.0.0.1 --port 8044' "$root\ai-service" 'http://127.0.0.1:8044/health'
 Start-ResQProcess 'api' (Get-Command java.exe).Source '-jar backend/target/resqnet-1.0.0.jar' $root 'http://127.0.0.1:8043/actuator/health'
 Start-ResQProcess 'web' (Get-Command node.exe).Source 'node_modules/vite/bin/vite.js preview' "$root\frontend" 'http://127.0.0.1:5174'
 }catch{Stop-ResQNet;throw}
 Write-Host 'API http://127.0.0.1:8043/swagger-ui.html  AI http://127.0.0.1:8044/docs'
 if(!$NoBrowser){Start-Process 'http://127.0.0.1:5174'}
}
switch($Operation){
 'CheckEnvironment'{Test-ResQPrerequisites}
 'Setup'{Initialize-ResQNet}
 'BuildProject'{Build-ResQNet}
 'Start'{Start-ResQNet}
 'Stop'{Stop-ResQNet}
 'RunTests'{
 Push-Location legacy/ResQNet
 try{& $py -B -m unittest -v; Assert-ResQExit}finally{Pop-Location}
 mvn.cmd -B -f backend/pom.xml test;Assert-ResQExit
 & $py -m pytest -q ai-service;Assert-ResQExit
 npm.cmd --prefix frontend test;Assert-ResQExit
 }
 'ResetDemo'{
 if($env:DB_URL -or $env:DEMO -eq 'false'){throw 'Reset only supports the bundled H2 exercise.'}
 if(Test-Path "$state\api.json"){throw 'Stop the project before reset.'}
 $db="$root\.local\exercise.mv.db"
 if(Test-Path $db){
 $backup="$root\.local\exercise-$([guid]::NewGuid()).mv.db"
 Move-Item -LiteralPath $db -Destination $backup
 Write-Host "Backed up exercise to $backup. Start to seed a fresh demo."
 }}
 default {throw 'Unknown operation'}
}
