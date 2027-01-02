module.exports = {
  apps: [
    {
      name: "santisoft-automatizacion",
      script: "node_modules/next/dist/bin/next",
      args: "start",
      instances: 1,
      exec_mode: "fork",
      max_memory_restart: "450M",
      env: {
        PORT: 3003,
        NODE_ENV: "production"
      },
      env_production: {
        PORT: 3003,
        NODE_ENV: "production"
      }
    }
  ]
};
