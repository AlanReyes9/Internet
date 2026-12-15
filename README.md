# Usar el internet de mi casa desde el celular (fuera de casa)

Objetivo: que el celular, estando en la calle (datos móviles o un Wi‑Fi público),
navegue **saliendo a internet por la conexión de la casa**, como si estuviera ahí.

Lo correcto para esto no es un "proxy" suelto, sino una **VPN hacia tu casa**:
el celular crea un túnel cifrado hasta un equipo en tu casa y todo el tráfico
sale por tu módem. Ventajas: cifra todo (útil en Wi‑Fi públicos), funciona con
todas las apps (no solo el navegador) y puedes ver tus dispositivos de casa.

> ⚠️ Importante: la VPN **no te da internet gratis**. El celular necesita
> *alguna* conexión (datos o Wi‑Fi) para llegar a tu casa. Lo que cambia es
> por dónde sale tu tráfico. Además, el ancho de banda queda limitado por la
> **velocidad de subida** de tu internet de casa.

---

## ¿Qué opción elijo?

| Opción | Dificultad | Abrir puertos en el router | Funciona con CGNAT* | Costo |
|---|---|---|---|---|
| **1. Tailscale (exit node)** ⭐ recomendada | Muy fácil | No | Sí | Gratis (uso personal) |
| **2. WireGuard con wg-easy (Docker)** | Media | Sí (51820/UDP) | No | Gratis |
| **3. VPN integrada en el router** | Fácil–media | Lo hace el router | No | Gratis si tu router lo trae |

\*CGNAT: muchos proveedores (Telmex, Izzi, Totalplay, Megacable, etc.) a veces
no te dan una IP pública propia. Si es tu caso, **solo la opción 1 funciona**
sin pedirle nada a tu proveedor. Ver [cómo saber si tienes CGNAT](#cómo-saber-si-tienes-cgnat).

En todos los casos necesitas **un equipo encendido en casa** (PC, laptop,
Raspberry Pi, mini‑PC, NAS, un celular/tablet Android viejo o una Apple TV),
excepto en la opción 3 donde lo hace el router.

---

## Opción 1: Tailscale con "Exit Node" (recomendada)

Tailscale es una app basada en WireGuard que conecta tus dispositivos sin
configurar el router. Un equipo de casa se marca como **exit node** (nodo de
salida) y el celular manda todo su tráfico por él.

Docs oficiales:
- Configurar exit node: https://tailscale.com/kb/1103/exit-nodes
- Usar un exit node: https://tailscale.com/docs/features/exit-nodes/use

### Paso 1 — Crea la cuenta
Entra a https://tailscale.com e inicia sesión con Google, Microsoft, Apple o GitHub.
Usa **la misma cuenta** en todos tus dispositivos.

### Paso 2 — Instala Tailscale en el equipo de casa y actívalo como exit node

**Windows / macOS:** instala desde https://tailscale.com/download, inicia sesión,
y en el ícono de Tailscale (bandeja / barra de menú) elige
**Exit node → Run exit node** (en Windows: "Run exit node…" y confirmar).

**Linux (incluye Raspberry Pi):**
```bash
curl -fsSL https://tailscale.com/install.sh | sh

# Activar reenvío de IP (necesario para exit node)
echo 'net.ipv4.ip_forward = 1' | sudo tee -a /etc/sysctl.d/99-tailscale.conf
echo 'net.ipv6.conf.all.forwarding = 1' | sudo tee -a /etc/sysctl.d/99-tailscale.conf
sudo sysctl -p /etc/sysctl.d/99-tailscale.conf

# Anunciar este equipo como exit node
sudo tailscale up
sudo tailscale set --advertise-exit-node
```

**Android viejo en casa:** abre la app Tailscale → **Exit Node** → **Run as exit node**.

**iPhone/iPad/Apple TV en casa:** app Tailscale → **Exit Node** → **Run Exit Node**.

### Paso 3 — Aprueba el exit node
1. Ve a https://login.tailscale.com/admin/machines
2. Busca tu equipo de casa (tendrá la etiqueta **Exit Node**).
3. Menú **⋯** → **Edit route settings** → marca **Use as exit node** → **Save**.
4. Recomendado: en el mismo menú elige **Disable key expiry** para que el equipo
   de casa no se desconecte solo cada 180 días.

### Paso 4 — En el celular
1. Instala **Tailscale** (Play Store / App Store) e inicia sesión con la misma cuenta.
2. Activa la conexión.
3. Toca **Exit Node** y elige tu equipo de casa.
   - Si además quieres ver tu impresora, NAS, cámaras, etc., activa **Allow LAN access**.
4. Para dejar de usarlo: **Exit Node → None**.

### Paso 5 — Comprueba
Con datos móviles, abre https://ifconfig.me (o busca "cuál es mi IP").
Debe salir **la misma IP que ves cuando estás conectado al Wi‑Fi de tu casa**.

---

## Opción 2: Servidor WireGuard propio con wg-easy (Docker)

Control total y sin depender de un servicio externo, pero requiere **IP pública**
(sin CGNAT) y abrir un puerto en el router.

Docs oficiales: https://wg-easy.github.io/wg-easy/latest/

### Requisitos
- Un equipo Linux en casa (Raspberry Pi, mini‑PC, servidor) con Docker:
  ```bash
  curl -fsSL https://get.docker.com | sh
  ```
- Acceso a la configuración de tu router/módem.

### Paso 1 — Fija la IP local del equipo
En el router, reserva una IP fija (DHCP reservation) para el equipo, p. ej. `192.168.1.50`.

### Paso 2 — Levanta el servidor
Este repo incluye [`wg-easy/docker-compose.yml`](wg-easy/docker-compose.yml):
```bash
git clone <este-repo> && cd Internet/wg-easy
sudo docker compose up -d
```

### Paso 3 — Configura desde el panel
Desde una PC **en tu casa**, abre `http://192.168.1.50:51821`:
1. Crea el usuario administrador.
2. En **Host** pon tu IP pública o, mejor, un dominio DNS dinámico (paso 5).
3. Puerto: `51820`.

### Paso 4 — Abre el puerto en el router
En el router: *Port forwarding / Redirección de puertos / Servidor virtual*:

| Protocolo | Puerto externo | IP interna | Puerto interno |
|---|---|---|---|
| UDP | 51820 | 192.168.1.50 | 51820 |

> 🔒 **No** abras el 51821 (panel). Solo el 51820/UDP.

### Paso 5 — DNS dinámico (tu IP de casa cambia)
Usa un servicio gratuito como **DuckDNS** (https://www.duckdns.org) o **No‑IP**:
obtienes algo como `micasa.duckdns.org` que siempre apunta a tu IP. Muchos
routers ya traen la opción DDNS integrada. Pon ese nombre en **Host** en wg-easy.

### Paso 6 — Conecta el celular
1. En el panel de wg-easy: **New / Nuevo cliente** → nombre "celular".
2. Instala la app oficial **WireGuard** (Play Store / App Store).
3. En la app: **+** → **Escanear código QR** → escanea el QR que muestra el panel.
4. Activa el túnel. Comprueba en https://ifconfig.me con datos móviles.

---

## Opción 3: Servidor VPN integrado en el router

Varios routers ya traen servidor VPN; revisa si el tuyo lo tiene antes de instalar nada:

- **ASUS:** *VPN → VPN Server* (WireGuard u OpenVPN). Guía: https://www.asus.com/support/faq/1050088/
- **TP‑Link (Archer/Deco):** *Avanzado → Servidor VPN* (OpenVPN/WireGuard).
- **GL.iNet:** *VPN → WireGuard Server* (muy sencillo).
- **FRITZ!Box:** *Internet → Permit Access → VPN (WireGuard)*.
- **OpenWrt:** paquete `luci-proto-wireguard`.

El router genera un archivo o QR que importas en la app **WireGuard** u
**OpenVPN Connect** del celular. Igual que la opción 2, requiere IP pública.

Los módems que entrega el proveedor (Telmex/Izzi/Totalplay) normalmente **no**
tienen servidor VPN; en ese caso usa la opción 1.

---

## Cómo saber si tienes CGNAT

1. Entra a la página de tu router y busca la **IP WAN** (estado de internet).
2. Compárala con la que te da https://ifconfig.me desde casa.
3. Si **son distintas**, o la IP WAN empieza con `100.64.` a `100.127.`, `10.`,
   `172.16.`–`172.31.` o `192.168.` → **tienes CGNAT**.
   - Usa la **opción 1 (Tailscale)**, o
   - Pide a tu proveedor una **IP pública** (a veces es gratis llamando, a veces con costo).

---

## Alternativa: proxy en lugar de VPN

Si de verdad quieres solo un proxy (solo el navegador, no todas las apps):
con Tailscale ya instalado puedes correr un proxy SOCKS5 en el equipo de casa
(p. ej. `microsocks` o `dante`) escuchando **solo en la IP de Tailscale**
(`100.x.x.x`) y configurarlo en el navegador del celular. Aun así, la VPN con
exit node es más simple y protege todas las apps, así que se recomienda esa.

> ❌ Nunca expongas un proxy abierto a internet: lo usarían otros y podrías
> terminar con tu IP bloqueada o con problemas legales.

---

## Seguridad y consejos
- Mantén actualizado el equipo de casa, el router y las apps.
- Usa contraseñas fuertes en el router y en el panel de wg-easy.
- Desconfigura/borrar del panel los clientes (celulares) que pierdas.
- El equipo de casa debe estar **siempre encendido** y sin modo suspensión.
- Revisa el contrato de tu proveedor: algunos prohíben "servidores" en planes
  residenciales (en la práctica, uso personal casi nunca es problema).

## Solución de problemas
| Síntoma | Causa probable | Solución |
|---|---|---|
| Tailscale conecta pero no hay internet | Exit node no aprobado o sin IP forwarding | Repite pasos 2 y 3 de la opción 1 |
| WireGuard muestra "handshake" pero no navega | Falta reenvío de IP / DNS | Revisa que el contenedor esté corriendo y el DNS en el panel |
| WireGuard no hace handshake | Puerto no abierto, CGNAT o IP cambiada | Verifica port forwarding, CGNAT y DDNS |
| Muy lento | Velocidad de subida de casa baja | Normal: el límite es la subida de tu plan |
