param([string]$Docx, [string]$Saida, [string]$Pdf)
$ErrorActionPreference = "Stop"
$w = New-Object -ComObject Word.Application
$w.Visible = $false; $w.DisplayAlerts = 0
try {
  $d = $w.Documents.Open($Docx)
  $d.Repaginate()
  if ($d.TablesOfContents.Count -gt 0) { $d.TablesOfContents.Item(1).Update() }
  $d.Fields.Update() | Out-Null
  $d.Repaginate()
  $d.ExportAsFixedFormat($Pdf, 17)
  $paginas = $d.ComputeStatistics(2)
  $d.SaveAs2($Saida, 16)
  Write-Output ("OK paginas=" + $paginas)
  $d.Close(0)
} finally { $w.Quit() }
