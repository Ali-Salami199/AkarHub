@echo off
setlocal
set BACKUP_DIR=backups
if not exist "%BACKUP_DIR%" mkdir "%BACKUP_DIR%"
for /f %%i in ('powershell -NoProfile -Command "Get-Date -Format yyyyMMdd_HHmmss"') do set STAMP=%%i
if defined DATABASE_URL (
  echo For PostgreSQL use backup_database.sh with pg_dump, or run pg_dump manually.
) else (
  if exist db.sqlite3 copy /Y db.sqlite3 "%BACKUP_DIR%\akarhub_%STAMP%.sqlite3" >nul
)
if exist media powershell -NoProfile -Command "Compress-Archive -Path media -DestinationPath '%BACKUP_DIR%\media_%STAMP%.zip' -Force"
echo Backup saved in %BACKUP_DIR%
pause
