#!/usr/bin/env bash
# Publica Juegos en Familia en https://juegosenfamilia.web.app (correr en Cloud Shell, con la sesión de Google ya abierta).
set -e
P=loteria-familiar-6b131
cd ~ && rm -rf jf && git clone -q --depth 1 https://github.com/JosNeto12/loteria-familiar.git jf && cd jf
firebase hosting:sites:list --project "$P" | grep -q juegosenfamilia || firebase hosting:sites:create juegosenfamilia --project "$P" --non-interactive
firebase deploy --only hosting:juegosenfamilia --project "$P" --non-interactive
echo "LISTO: https://juegosenfamilia.web.app"
