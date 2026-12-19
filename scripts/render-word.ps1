$ErrorActionPreference='Stop'
$docx=(Resolve-Path 'deliverables/ResQNet_Final_Project_Report.docx').Path
$word=New-Object -ComObject Word.Application
$word.Visible=$false
$word.DisplayAlerts=0
$word.AutomationSecurity=3
try {
 $document=$word.Documents.Open($docx,$false,$true,$false)
 try {
  $document.Repaginate()
  $document.ExportAsFixedFormat([IO.Path]::ChangeExtension($docx,'pdf'),17)
 } finally {$document.Close($false)}
} finally {$word.Quit()}
