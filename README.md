# Bitnovo Wallet — mini-backend

Backend mínimo (Express) para la demo del challenge. Expone dos endpoints que envían el
link de pago por **email** (Resend) y por **WhatsApp** (Twilio Sandbox).

## Endpoints

- `GET  /health` → estado y si Resend/Twilio están configurados.
- `POST /send-email` → body `{ to, link, amount }` → envía el email con Resend.
- `POST /send-whatsapp` → body `{ to, link, amount }` → envía el WhatsApp con Twilio.

## Puesta en marcha

```bash
cd server
npm install
cp .env.example .env   # en Windows: copy .env.example .env
# completá las claves en .env
npm run dev
```

El server queda en `http://localhost:4000`.

## Resend (email) — modo test

1. Creá una cuenta gratis en https://resend.com.
2. Copiá tu **API key** en `RESEND_API_KEY`.
3. En modo test el remitente debe ser `onboarding@resend.dev` (ya está por defecto) y
   **solo podés enviar al email con el que te registraste**.
4. Recomendado: poné ese email en `RESEND_TO_OVERRIDE` para que SIEMPRE llegue a tu casilla
   (sin importar qué email escriba la app en la demo).

## Twilio (WhatsApp) — sandbox

1. Creá una cuenta en https://www.twilio.com y entrá a la consola.
2. Copiá `Account SID` y `Auth Token` en `TWILIO_ACCOUNT_SID` y `TWILIO_AUTH_TOKEN`.
3. Activá el sandbox de WhatsApp: **Messaging → Try it out → Send a WhatsApp message**.
4. ⚠️ **IMPORTANTE:** desde el WhatsApp del teléfono que va a RECIBIR el mensaje, mandá
   `join <palabra-clave>` (la palabra que te muestra Twilio) al número del sandbox
   `+1 415 523 8886`. Esto habilita el envío durante 24 hs.
5. El número receptor se envía en formato internacional, ej: `+34600111222`.

> Nota: el sandbox solo puede enviar a números que hicieron el `join`. Para enviar a
> cualquier número hace falta una cuenta de WhatsApp Business API aprobada (producción).
