#!/usr/bin/env bash
# Prepara un servidor Ubuntu/Debian nuevo para Fixer. Se corre UNA vez, como root, por SSH:
#   curl -fsSL <este archivo> | bash        (o copiarlo y correrlo)
#
# Deja: un usuario sin root ("fixer") con tu llave SSH, SSH solo con llave, firewall (22, 80, 443),
# fail2ban, actualizaciones de seguridad automáticas, Docker y el cron del respaldo.
# Antes de cerrar la sesión de root, abre OTRA terminal y comprueba que entras como "fixer".
set -euo pipefail

[[ $EUID -eq 0 ]] || { echo "Córrelo como root." >&2; exit 1; }
USUARIO="${USUARIO:-fixer}"
LLAVE_SSH="${LLAVE_SSH:?Pasa tu llave pública: LLAVE_SSH='ssh-ed25519 AAAA… tú@equipo'}"
REPO_DIR="${REPO_DIR:-/home/$USUARIO/fixer}"

export DEBIAN_FRONTEND=noninteractive
apt-get update -y
apt-get install -y ca-certificates curl gnupg ufw fail2ban unattended-upgrades git

# 1. Usuario sin root, con tu llave.
id "$USUARIO" >/dev/null 2>&1 || adduser --disabled-password --gecos "" "$USUARIO"
install -d -m 700 -o "$USUARIO" -g "$USUARIO" "/home/$USUARIO/.ssh"
grep -qF "$LLAVE_SSH" "/home/$USUARIO/.ssh/authorized_keys" 2>/dev/null || echo "$LLAVE_SSH" >> "/home/$USUARIO/.ssh/authorized_keys"
chown "$USUARIO:$USUARIO" "/home/$USUARIO/.ssh/authorized_keys"
chmod 600 "/home/$USUARIO/.ssh/authorized_keys"

# 2. SSH: solo con llave, sin root.
cat > /etc/ssh/sshd_config.d/99-fixer.conf <<'SSH'
PasswordAuthentication no
KbdInteractiveAuthentication no
PermitRootLogin no
SSH
sshd -t && systemctl reload ssh

# 3. Firewall: solo SSH y web. Postgres no se expone (además, el compose no publica su puerto).
ufw default deny incoming
ufw default allow outgoing
ufw allow 22/tcp
ufw allow 80/tcp
ufw allow 443/tcp
ufw --force enable

# 4. fail2ban para SSH y actualizaciones de seguridad automáticas.
systemctl enable --now fail2ban
dpkg-reconfigure -f noninteractive unattended-upgrades

# 5. Docker (repositorio oficial).
if ! command -v docker >/dev/null; then
  install -m 0755 -d /etc/apt/keyrings
  . /etc/os-release
  curl -fsSL "https://download.docker.com/linux/$ID/gpg" -o /etc/apt/keyrings/docker.asc
  chmod a+r /etc/apt/keyrings/docker.asc
  echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/$ID $VERSION_CODENAME stable" > /etc/apt/sources.list.d/docker.list
  apt-get update -y
  apt-get install -y docker-ce docker-ce-cli containerd.io docker-compose-plugin
fi
usermod -aG docker "$USUARIO"
# Los registros de los contenedores no deben llenar el disco.
cat > /etc/docker/daemon.json <<'JSON'
{ "log-driver": "json-file", "log-opts": { "max-size": "10m", "max-file": "5" } }
JSON
systemctl restart docker

# 6. Cron del respaldo: todos los días a las 02:30 (hora de Guatemala, UTC-6 = 08:30 UTC).
CRON="30 8 * * * cd $REPO_DIR && docker compose -f infra/compose.yml --env-file infra/.env --profile herramientas run --rm respaldo respaldo >> /var/log/fixer-respaldo.log 2>&1"
( crontab -u "$USUARIO" -l 2>/dev/null | grep -vF "respaldo respaldo" ; echo "$CRON" ) | crontab -u "$USUARIO" -
touch /var/log/fixer-respaldo.log && chown "$USUARIO:$USUARIO" /var/log/fixer-respaldo.log

echo
echo "Listo. Ahora, desde OTRA terminal, comprueba:  ssh $USUARIO@<este-servidor>"
echo "Después: clona el repositorio en $REPO_DIR, copia infra/.env.example a infra/.env, llénalo y levanta con:"
echo "  docker compose -f infra/compose.yml --env-file infra/.env up -d --build"
