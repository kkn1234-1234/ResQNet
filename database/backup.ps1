param([Parameter(Mandatory)][string]$OutputFile)
$ErrorActionPreference='Stop'
if(Test-Path $OutputFile){throw 'Choose a new filename'}
docker compose exec -T db pg_dump -U exercise -d resqnet -Fc -f /tmp/resqnet.dump
if($LASTEXITCODE){throw 'Dump failed'}
docker compose cp db:/tmp/resqnet.dump $OutputFile
if($LASTEXITCODE){throw 'Copy failed'}
