@echo off
rem Opens the "UnTidl_Pixel" Android emulator (it lives on D: because C: is almost full).
set "ANDROID_AVD_HOME=D:\Android\avd"
cd /d "%LOCALAPPDATA%\Android\Sdk\emulator"
start "UnTidl emulator" emulator.exe -avd UnTidl_Pixel -no-metrics
