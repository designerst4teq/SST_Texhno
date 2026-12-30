# Run this script as Administrator in PowerShell to configure local MongoDB 8.2 as a single-node replica set (rs0)
# for full multi-document ACID transactions support.

$cfgPath = "C:\Program Files\MongoDB\Server\8.2\bin\mongod.cfg"

if (-not (Test-Path $cfgPath)) {
    Write-Error "MongoDB config not found at $cfgPath. Update path for your installed MongoDB version."
    exit 1
}

$content = Get-Content $cfgPath -Raw
if ($content -match "replSetName") {
    Write-Host "Replica set is already configured in mongod.cfg." -ForegroundColor Green
} else {
    Copy-Item $cfgPath "$cfgPath.bak" -Force
    $updated = $content -replace "#replication:", "replication:`r`n  replSetName: rs0"
    if ($updated -eq $content) {
        $updated = $content + "`r`nreplication:`r`n  replSetName: rs0`r`n"
    }
    Set-Content $cfgPath $updated
    Write-Host "Updated mongod.cfg (backup saved at $cfgPath.bak)." -ForegroundColor Yellow
}

Write-Host "Restarting MongoDB service..." -ForegroundColor Cyan
Restart-Service MongoDB
Start-Sleep -Seconds 3

Write-Host "Initializing replica set rs0 using Node.js driver..." -ForegroundColor Cyan
node -e "
const { MongoClient } = require('mongodb');
(async () => {
  const client = new MongoClient('mongodb://127.0.0.1:27017/?directConnection=true');
  await client.connect();
  try {
    await client.db('admin').command({ replSetInitiate: { _id: 'rs0', members: [{ _id: 0, host: '127.0.0.1:27017' }] } });
    console.log('Replica set rs0 initiated successfully!');
  } catch (e) {
    console.log('Status:', e.message);
  } finally {
    await client.close();
  }
})();
"
Write-Host "`nUpdate your .env.local MONGODB_URI to:" -ForegroundColor Green
Write-Host "MONGODB_URI=mongodb://127.0.0.1:27017/sst_billing?replicaSet=rs0" -ForegroundColor White
