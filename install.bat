@echo off
 title AccessEase - Install Dependencies
 echo ======================================
 echo        AccessEase Setup
 echo ======================================
 echo Installing root dependencies...
 call npm.cmd install
 if errorlevel 1 goto failed
 echo Installing backend dependencies...
 call npm.cmd --prefix server install
 if errorlevel 1 goto failed
 echo Installing frontend dependencies...
 call npm.cmd --prefix client install
 if errorlevel 1 goto failed
 echo.
 echo Setup completed successfully.
 echo Now double-click start.bat to run AccessEase.
 pause
 exit /b 0
:failed
 echo.
 echo Installation failed. Check your internet connection and Node.js installation.
 pause
 exit /b 1
