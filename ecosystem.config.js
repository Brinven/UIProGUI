module.exports = {
  apps: [{
    name: 'uipro-gui',
    script: 'server.js',
    watch: false,
    env: { PORT: 3458, NODE_ENV: 'production' }
  }]
}
