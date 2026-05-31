import 'dotenv/config';
import cors from 'cors';
import express from 'express';
import { Resend } from 'resend';
import twilio from 'twilio';

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 4000;

// --- Resend ---
const resendApiKey = process.env.RESEND_API_KEY?.trim();
const resend = resendApiKey ? new Resend(resendApiKey) : null;
const resendFrom = process.env.RESEND_FROM?.trim() || 'onboarding@resend.dev';
const resendToOverride = process.env.RESEND_TO_OVERRIDE?.trim();

// --- Twilio ---
const twilioSid = process.env.TWILIO_ACCOUNT_SID?.trim();
const twilioToken = process.env.TWILIO_AUTH_TOKEN?.trim();
const twilioClient = twilioSid && twilioToken ? twilio(twilioSid, twilioToken) : null;
const twilioFrom = process.env.TWILIO_WHATSAPP_FROM?.trim() || 'whatsapp:+14155238886';

const buildMessage = (amountLabel, link) => {
  const amountText = amountLabel ? ` de ${amountLabel}` : '';
  return `Hola, puedes completar tu pago${amountText} a través de Bitnovo Pay aquí: ${link}`;
};

app.get('/health', (_req, res) => {
  res.json({ ok: true, resend: Boolean(resend), twilio: Boolean(twilioClient) });
});

app.post('/send-email', async (req, res) => {
  try {
    const { to, link, amount } = req.body ?? {};

    if (!link) {
      return res.status(400).json({ ok: false, error: 'Falta el link de pago.' });
    }
    if (!resend) {
      return res.status(500).json({ ok: false, error: 'RESEND_API_KEY no configurada en el backend.' });
    }

    const recipient = resendToOverride || to;
    if (!recipient) {
      return res.status(400).json({ ok: false, error: 'Falta el email destino.' });
    }

    console.log(`[email] → Enviando a ${recipient} | link: ${link}`);
    const message = buildMessage(amount, link);
    const { data, error } = await resend.emails.send({
      from: `Bitnovo Pay <${resendFrom}>`,
      to: [recipient],
      subject: 'Tu solicitud de pago de Bitnovo',
      html: `
        <div style="font-family:Arial,sans-serif;color:#123B72">
          <p>${message}</p>
          <p style="margin:24px 0">
            <a href="${link}" style="background:#035AC5;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none">
              Pagar ahora
            </a>
          </p>
          <p style="color:#7E96B2;font-size:12px">${link}</p>
        </div>
      `,
    });

    if (error) {
      console.error(`[email] ✗ Error de Resend: ${error.message}`);
      return res.status(502).json({ ok: false, error: error.message ?? 'Error de Resend.' });
    }

    console.log(`[email] ✓ Enviado | id=${data?.id} → ${recipient}`);
    return res.json({ ok: true, id: data?.id, recipient });
  } catch (err) {
    console.error(`[email] ✗ ${err.message}`);
    return res.status(500).json({ ok: false, error: err.message });
  }
});

app.post('/send-whatsapp', async (req, res) => {
  try {
    const { to, link, amount } = req.body ?? {};

    if (!link) {
      return res.status(400).json({ ok: false, error: 'Falta el link de pago.' });
    }
    if (!to) {
      return res.status(400).json({ ok: false, error: 'Falta el número destino.' });
    }
    if (!twilioClient) {
      return res.status(500).json({ ok: false, error: 'Credenciales de Twilio no configuradas en el backend.' });
    }

    const digits = String(to).replace(/[^\d+]/g, '');
    const e164 = digits.startsWith('+') ? digits : `+${digits}`;
    const message = buildMessage(amount, link);

    console.log(`[whatsapp] → Enviando a ${e164} | link: ${link}`);
    const result = await twilioClient.messages.create({
      from: twilioFrom,
      to: `whatsapp:${e164}`,
      body: message,
    });

    console.log(`[whatsapp] ✓ Aceptado por Twilio | sid=${result.sid} status=${result.status} → ${e164}`);

    // "queued"/"accepted" NO es "entregado". Consultamos el estado final unos segundos
    // después para loguear si realmente se entregó o falló (y con qué código de error).
    setTimeout(async () => {
      try {
        const msg = await twilioClient.messages(result.sid).fetch();
        if (msg.errorCode) {
          console.error(
            `[whatsapp] · estado final: ${msg.status} | errorCode=${msg.errorCode} (${msg.errorMessage}) → ${e164}`,
          );
        } else {
          console.log(`[whatsapp] · estado final: ${msg.status} → ${e164}`);
        }
      } catch (statusErr) {
        console.error(`[whatsapp] · no se pudo consultar el estado: ${statusErr.message}`);
      }
    }, 5000);

    return res.json({ ok: true, sid: result.sid });
  } catch (err) {
    // Twilio devuelve mensajes útiles (ej: el número no se unió al sandbox).
    console.error(`[whatsapp] ✗ ${err.message}`);
    return res.status(502).json({ ok: false, error: err.message });
  }
});

app.listen(PORT, () => {
  console.log(`Bitnovo mini-backend escuchando en http://localhost:${PORT}`);
  console.log(`  Resend:  ${resend ? 'configurado' : 'SIN API KEY'}`);
  console.log(`  Twilio:  ${twilioClient ? 'configurado' : 'SIN credenciales'}`);
});
