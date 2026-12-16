module.exports = {
  apps: [
    {
      name: 'toplede-backend-staging',
      cwd: '/var/www/toplede/apps/toplede-staging/apps/backend',
      script: 'dist/main.js',
      interpreter: 'node',
      instances: 1,
      exec_mode: 'fork',
      env: {
        NODE_ENV: 'staging',
        PORT: 3001
      },
      error_file: '/var/log/toplede/backend-staging.err.log',
      out_file: '/var/log/toplede/backend-staging.out.log',
      merge_logs: true,
      time: true,
      max_memory_restart: '512M'
    }
  ]
};
