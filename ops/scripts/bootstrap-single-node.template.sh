#!/usr/bin/env bash
set -euo pipefail

export DEBIAN_FRONTEND=noninteractive

apt-get update
apt-get install -y ca-certificates curl gnupg lsb-release unzip nginx mysql-client ufw

mkdir -p /etc/apt/keyrings

if [ ! -f /etc/apt/keyrings/docker.asc ]; then
  curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
  chmod a+r /etc/apt/keyrings/docker.asc
fi

if [ ! -f /etc/apt/sources.list.d/docker.list ]; then
  echo \
    "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu \
    $(. /etc/os-release && echo "$VERSION_CODENAME") stable" \
    > /etc/apt/sources.list.d/docker.list
fi

apt-get update
apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin

curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
apt-get install -y nodejs
npm install -g pm2

mkdir -p /var/www/toplede/apps
mkdir -p /data/toplede/mysql/data
mkdir -p /data/toplede/mysql/conf
mkdir -p /data/toplede/mysql/log
mkdir -p /data/toplede/backups/mysql
mkdir -p /var/log/toplede

chown -R root:root /var/www/toplede
chown -R root:root /data/toplede
chown -R root:root /var/log/toplede

systemctl enable docker
systemctl enable nginx

ufw allow OpenSSH
ufw allow 80/tcp
ufw allow 443/tcp
ufw --force enable

echo "Bootstrap completed."
echo "Next steps:"
echo "1. upload project files to /var/www/toplede"
echo "2. start MySQL docker compose"
echo "3. create backend .env from ops/env/backend.production.single-node.env.template"
echo "4. build backend and start PM2"
