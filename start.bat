@echo off
pm2 start server.js --name uipro-gui --watch
pm2 save
