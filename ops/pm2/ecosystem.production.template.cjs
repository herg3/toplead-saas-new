module.exports = {
  apps: [
    {
      name: 'toplede-backend',
      cwd: '/var/www/toplede/apps/backend',
      script: 'dist/main.js',
      interpreter: 'node',
      instances: 1,
      exec_mode: 'fork',
      env: {
        NODE_ENV: 'production',
        PORT: 3000
      },
      error_file: '/var/log/toplede/backend.err.log',
      out_file: '/var/log/toplede/backend.out.log',
      merge_logs: true,
      time: true,
      max_memory_restart: '512M'
    }
  ]
};
