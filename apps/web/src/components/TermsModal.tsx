'use client'

// AppleFamily Tree — Modal legal con 3 pestañas: Términos, Privacidad, Cookies.
//
// Contenido ajustado a:
//   - LFPDPPP (México) → derechos ARCO con canal de contacto efectivo
//   - GDPR (UE)        → bases legales, derechos del titular, DPO opcional
//   - COPPA / LFPDPPP → tratamiento especial de menores
//
// Correo legal: legal@applefamilytree.com (crear forwarding gratis en GoDaddy
// hacia tu correo real). No usar no-reply porque invalida el canal ARCO.
//
// Familia Plus (plan de pago): cubierto en Términos §6–§9 conforme a la LFPC
// (precio total en MXN, condiciones de cobro, cancelación y reembolsos) y en
// Privacidad §5 (Stripe como encargado del pago).
// PENDIENTE: llenar LEGAL_NAME / LEGAL_RFC / LEGAL_ADDRESS con los datos reales.

import React, { useState } from 'react'
import { X, Shield, FileText, Cookie, Mail } from 'lucide-react'
import { PLUS_PRICES, FREE_PHOTO_LIMIT } from '@/lib/familyPlan'

interface TermsModalProps {
  onClose: () => void
  initialTab?: 'terms' | 'privacy' | 'cookies'
}

const CONTACT_EMAIL = 'legal@applefamilytree.com'
const COMPANY_NAME = 'AppleFamily Tree'
const LAST_UPDATED = '4 de diciembre de 2026'
// Datos del proveedor exigidos por la LFPC / LFPDPPP. Llenar antes de cobrar.
const LEGAL_NAME = '[RAZÓN SOCIAL]'
const LEGAL_RFC = '[RFC]'
const LEGAL_ADDRESS = '[DOMICILIO FISCAL]'
const REFUND_DAYS = 10
const mxn = (n: number) => `$${n.toLocaleString('es-MX')} MXN`

type Tab = 'terms' | 'privacy' | 'cookies'

export default function TermsModal({ onClose, initialTab = 'terms' }: TermsModalProps) {
  const [tab, setTab] = useState<Tab>(initialTab)

  return (
    <div style={overlayStyle} onClick={onClose}>
      <div style={modalStyle} onClick={e => e.stopPropagation()}>
        <div style={headerStyle}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <Shield size={24} color="#D4AF37" />
            <h2 style={titleStyle}>{COMPANY_NAME} — Legal</h2>
          </div>
          <button onClick={onClose} style={closeButtonStyle} aria-label="Cerrar">
            <X size={22} />
          </button>
        </div>

        <div style={tabsStyle}>
          <TabBtn active={tab === 'terms'}   onClick={() => setTab('terms')}   icon={<FileText size={14} />} label="Términos" />
          <TabBtn active={tab === 'privacy'} onClick={() => setTab('privacy')} icon={<Shield size={14} />}    label="Privacidad" />
          <TabBtn active={tab === 'cookies'} onClick={() => setTab('cookies')} icon={<Cookie size={14} />}    label="Cookies" />
        </div>

        <div style={contentStyle}>
          <p style={updatedStyle}>Última actualización: {LAST_UPDATED}</p>
          {tab === 'terms' && <Terms />}
          {tab === 'privacy' && <Privacy />}
          {tab === 'cookies' && <Cookies />}

          <div style={contactBoxStyle}>
            <Mail size={16} color="#D4AF37" />
            <span style={{ fontSize: '13px' }}>
              Dudas, consentimiento o derechos ARCO/GDPR:{' '}
              <a href={`mailto:${CONTACT_EMAIL}`} style={{ color: '#D4AF37', fontWeight: 700 }}>
                {CONTACT_EMAIL}
              </a>
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}

function TabBtn({ active, onClick, icon, label }: {
  active: boolean; onClick: () => void; icon: React.ReactNode; label: string;
}) {
  return (
    <button
      onClick={onClick}
      style={{
        ...tabBtnStyle,
        ...(active ? tabActiveStyle : {}),
      }}
    >
      {icon} {label}
    </button>
  )
}

function Terms() {
  return (
    <div>
      <H3>1. Aceptación</H3>
      <P>
        Al crear una cuenta o usar <strong>{COMPANY_NAME}</strong> (en adelante, el “Servicio”),
        aceptas estos Términos. Si no estás de acuerdo, no uses el Servicio.
      </P>

      <H3>2. Qué es el Servicio</H3>
      <P>
        {COMPANY_NAME} es una plataforma privada para que las familias documenten
        su genealogía: crear un árbol familiar, invitar familiares, compartir
        historias, fotos, videos (vía enlace externo), mensajes y eventos. El
        Servicio NO es una red social pública ni comercializa tus datos.
      </P>

      <H3>3. Elegibilidad y menores</H3>
      <P>
        Debes tener al menos <strong>14 años</strong> para crear una cuenta.
        Niñas, niños y adolescentes menores de 14 años pueden ser documentados
        en el árbol <em>por su tutor legal</em>, pero no pueden iniciar sesión
        hasta cumplir la edad mínima. El tutor es responsable del contenido que
        suba referente al menor.
      </P>

      <H3>4. Contenido del usuario</H3>
      <P>
        Conservas la titularidad de todo lo que subes (fotos, textos, datos).
        Al subirlo, nos otorgas una licencia limitada, no exclusiva y revocable
        <strong> únicamente para almacenarlo y mostrarlo a las personas con acceso
        a tu árbol</strong>. No lo usamos para entrenar IA, no lo vendemos, no lo
        indexamos públicamente.
      </P>
      <P>
        Te comprometes a no subir contenido ilegal, difamatorio, pornográfico,
        de odio, con datos personales de terceros sin consentimiento, o que
        viole derechos de autor.
      </P>

      <H3>5. Roles dentro del árbol</H3>
      <ul style={listStyle}>
        <li><strong>Owner</strong>: fundador, control total del árbol.</li>
        <li><strong>Admin</strong>: nombrado por el owner, edita contenido.</li>
        <li><strong>Member</strong>: edita solo su propia manzana (datos personales).</li>
      </ul>

      <H3>6. Planes: gratis y Familia Plus</H3>
      <P>
        El plan se contrata <strong>por familia (por árbol)</strong>, no por persona:
        basta con que <strong>una</strong> persona pague para que todos los miembros de
        ese árbol disfruten Familia Plus. Si perteneces a varios árboles, cada uno
        tiene su propio plan.
      </P>
      <ul style={listStyle}>
        <li>
          <strong>Plan gratis</strong>: hasta <strong>{FREE_PHOTO_LIMIT} fotos</strong> por
          familia y póster del árbol en tamaño <strong>Carta</strong>. Todo lo demás
          (árbol, historias, chat, eventos, invitaciones) sigue disponible.
        </li>
        <li>
          <strong>Familia Plus</strong>: fotos <strong>sin límite</strong>, póster en
          tamaño <strong>A3</strong> e insignia <strong>“Familia fundadora”</strong> para
          las familias que paguen el plan anual durante la oferta de lanzamiento.
        </li>
      </ul>

      <H3>7. Precios y formas de pago</H3>
      <ul style={listStyle}>
        <li>
          <strong>Plus anual</strong>: {mxn(PLUS_PRICES.anual)} por un año.
          Oferta de lanzamiento: {mxn(PLUS_PRICES.fundadores)} el primer año,
          mientras esté vigente y así se muestre al pagar.
        </li>
        <li><strong>Plus mensual</strong>: {mxn(PLUS_PRICES.mensual)} al mes.</li>
      </ul>
      <P>
        Los precios están en pesos mexicanos y son el <strong>precio total a
        pagar</strong>, con los impuestos aplicables (como el IVA) ya incluidos. No
        hay cargos ocultos. El precio que aparece en la pantalla de pago es el
        que se cobra.
      </P>
      <P>
        Los pagos se procesan con <strong>Stripe</strong>, una plataforma de pagos
        certificada. El plan anual se puede pagar con <strong>tarjeta</strong> de
        crédito o débito o en efectivo en <strong>OXXO</strong> (Familia Plus se activa
        cuando OXXO confirma el pago, normalmente en 1 a 2 días hábiles); el
        mensual, solo con tarjeta. <strong>{COMPANY_NAME} nunca ve ni guarda los
        datos de tu tarjeta</strong>: los captura y resguarda directamente Stripe.
      </P>

      <H3>8. Prueba gratis, duración y cancelación</H3>
      <ul style={listStyle}>
        <li>
          <strong>Prueba gratis</strong>: cada familia nueva tiene <strong>14 días</strong> de
          Familia Plus sin costo. Las familias que ya existían al lanzar Familia
          Plus recibieron <strong>30 días</strong> de cortesía. La prueba no pide
          tarjeta y <strong>al terminar no se cobra nada</strong>: la familia
          simplemente vuelve al plan gratis.
        </li>
        <li>
          <strong>Plan anual</strong>: es un <strong>pago único</strong> que cubre 1 año.
          <strong> No se renueva solo</strong> ni se vuelve a cobrar; si quieren
          seguir, alguien de la familia puede pagar otro año cuando quiera (el
          tiempo se suma al que ya tenían).
        </li>
        <li>
          <strong>Plan mensual</strong>: es una <strong>suscripción que se cobra
          automáticamente cada mes</strong> a la misma tarjeta hasta que la canceles.
          Puedes cancelarla cuando quieras, sin penalización, escribiendo
          a <strong>{CONTACT_EMAIL}</strong> desde el correo con el que pagaste.
          Si nos avisas al menos 3 días antes de tu siguiente cobro, ese cobro
          ya no se hace. Familia Plus sigue activo hasta el final del mes ya pagado.
        </li>
      </ul>

      <H3>9. Qué pasa cuando termina Familia Plus</H3>
      <P>
        Al terminar la prueba, el año pagado o la suscripción mensual, la familia
        regresa al plan gratis. <strong>No se borra nada</strong>: todas las fotos,
        historias y datos ya guardados se conservan y se siguen viendo. Lo único
        que cambia es que no se pueden subir fotos nuevas mientras la familia
        tenga {FREE_PHOTO_LIMIT} o más, y el póster vuelve a tamaño Carta. Si vuelven
        a contratar Plus, todo se desbloquea de inmediato.
      </P>

      <H3>10. Reembolsos</H3>
      <ul style={listStyle}>
        <li>
          <strong>Plan anual</strong>: si te arrepientes, escríbenos dentro de
          los <strong>{REFUND_DAYS} días naturales</strong> siguientes al pago y te
          devolvemos el <strong>100%</strong>, siempre que la familia no haya usado las
          funciones de Plus en ese tiempo (por ejemplo, subir fotos por encima
          de {FREE_PHOTO_LIMIT} o imprimir o descargar el póster A3). Al reembolsar, la familia
          regresa al plan gratis.
        </li>
        <li>
          <strong>Plan mensual</strong>: puedes cancelar en cualquier momento; no
          hay reembolsos parciales por el mes en curso.
        </li>
        <li>
          <strong>Cobros por error</strong> (cobro doble, cobro después de cancelar
          a tiempo, o un servicio que no recibiste) se devuelven siempre completos.
        </li>
      </ul>
      <P>
        Los reembolsos con tarjeta se hacen a la misma tarjeta (el banco puede
        tardar de 5 a 10 días hábiles en reflejarlo). Los pagos en OXXO se
        reembolsan por transferencia a la cuenta que nos indiques. Fuera de
        estos casos, aplican los derechos que te da la Ley Federal de Protección
        al Consumidor; si no quedas satisfecho con nuestra respuesta puedes
        acudir a la <strong>PROFECO</strong>.
      </P>

      <H3>11. Quién presta el Servicio</H3>
      <P>
        {COMPANY_NAME} es operado por <strong>{LEGAL_NAME}</strong>, RFC{' '}
        <strong>{LEGAL_RFC}</strong>, con domicilio en <strong>{LEGAL_ADDRESS}</strong>.
        Para dudas, aclaraciones, cancelaciones o reembolsos escribe
        a <strong>{CONTACT_EMAIL}</strong>; respondemos en un máximo de 5 días hábiles.
        Si necesitas factura, pídela al mismo correo dentro del mes en que pagaste.
      </P>

      <H3>12. Suspensión y cierre</H3>
      <P>
        Podemos suspender o cerrar una cuenta que viole estos Términos.
        También puedes borrar tu cuenta en cualquier momento desde Configuración.
        El borrado elimina tu cuenta y <strong>desvincula</strong> tu manzana del árbol;
        el contenido comunitario (mensajes, comentarios) puede quedar anonimizado.
      </P>

      <H3>13. Limitación de responsabilidad</H3>
      <P>
        El Servicio se ofrece <em>“tal cual”</em>. Hacemos nuestro mejor esfuerzo
        por disponibilidad y seguridad, pero no garantizamos funcionamiento
        ininterrumpido. Haz respaldos de contenido crítico.
      </P>

      <H3>14. Modificaciones</H3>
      <P>
        Podemos actualizar estos Términos. Te avisaremos por correo o dentro
        del app con al menos 15 días de antelación cuando cambios sean sustantivos.
        Un cambio de precio nunca afecta un periodo que ya pagaste; en el plan
        mensual, si sube el precio te avisaremos antes del siguiente cobro y
        podrás cancelar sin costo.
      </P>

      <H3>15. Ley aplicable</H3>
      <P>
        Estos Términos se rigen por las leyes de los Estados Unidos Mexicanos.
        Cualquier controversia se someterá a los tribunales competentes de México,
        sin perjuicio de tu derecho a acudir a la PROFECO como consumidor.
      </P>
    </div>
  )
}

function Privacy() {
  return (
    <div>
      <H3>1. Responsable</H3>
      <P>
        El responsable del tratamiento de tus datos es <strong>{LEGAL_NAME}</strong>,
        que opera <strong>{COMPANY_NAME}</strong>, con domicilio en{' '}
        <strong>{LEGAL_ADDRESS}</strong>. Puedes contactarnos en <strong>{CONTACT_EMAIL}</strong>.
      </P>

      <H3>2. Datos que recopilamos</H3>
      <ul style={listStyle}>
        <li><strong>Cuenta</strong>: correo, contraseña (cifrada), nombre.</li>
        <li><strong>Perfil familiar</strong>: nombre completo, fecha de nacimiento, fotos, relaciones familiares, biografía, ocupación, lugar de nacimiento.</li>
        <li><strong>Contenido</strong>: mensajes de chat, historias, comentarios, mensajes del Buzón.</li>
        <li><strong>Técnicos</strong>: IP, user-agent, timestamps de inicio de sesión.</li>
        <li><strong>Push subscription</strong>: endpoint y claves criptográficas (solo si activas notificaciones push).</li>
        <li>
          <strong>Pago (solo si contratas Familia Plus)</strong>: qué plan elegiste, monto,
          fecha, estado del pago y los identificadores que nos da Stripe. <strong>No
          recibimos ni guardamos el número de tu tarjeta</strong>.
        </li>
      </ul>

      <H3>3. Finalidades</H3>
      <ul style={listStyle}>
        <li>Prestar el servicio (visualizar árbol, mensajes, invitaciones).</li>
        <li>Enviarte notificaciones y correos del propio servicio, incluido el resumen semanal.</li>
        <li>Cobrar Familia Plus, activarlo para tu familia, atender reembolsos y emitir facturas.</li>
        <li>Seguridad (prevenir fraude, abuso, pérdida de datos).</li>
        <li>Cumplir obligaciones legales.</li>
      </ul>
      <P>
        <strong>NO</strong> usamos tus datos para publicidad, perfilado comercial
        o entrenamiento de IA.
      </P>

      <H3>4. Base legal (GDPR)</H3>
      <ul style={listStyle}>
        <li><strong>Ejecución del contrato</strong>: operar el servicio que contrataste, incluido el cobro de Familia Plus.</li>
        <li><strong>Consentimiento</strong>: push notifications, correos opcionales (como el resumen semanal).</li>
        <li><strong>Obligación legal</strong>: conservar registros de pagos para fines fiscales.</li>
        <li><strong>Interés legítimo</strong>: seguridad y prevención de fraude.</li>
      </ul>

      <H3>5. Compartir datos</H3>
      <P>Compartimos datos únicamente con proveedores necesarios para operar:</P>
      <ul style={listStyle}>
        <li><strong>Supabase</strong> (hosting de base de datos y auth) — EEUU.</li>
        <li><strong>Netlify</strong> (hosting del sitio) — EEUU.</li>
        <li>
          <strong>Resend</strong> (envío de correos: invitaciones y el resumen semanal de
          los domingos) — EEUU. Puedes dejar de recibir el resumen con el enlace
          “darte de baja” que viene en cada correo o en <em>Configuración →
          Notificaciones</em>.
        </li>
        <li>
          <strong>Stripe</strong> (procesa los pagos de Familia Plus) — EEUU/Irlanda.
          Le compartimos tu correo, el plan, el monto y un identificador interno de
          tu familia para saber qué árbol activar. Los datos de tarjeta, o tu
          nombre para la ficha de OXXO, los capturas directamente en la página
          de Stripe, que los trata conforme a su propio{' '}
          <a href="https://stripe.com/mx/privacy" target="_blank" rel="noopener noreferrer" style={{ color: '#D4AF37' }}>aviso de privacidad</a>.
        </li>
      </ul>
      <P>
        Todos cuentan con Cláusulas Contractuales Estándar (SCC) para transferencias
        internacionales. No vendemos ni cedemos tus datos a terceros con fines comerciales.
      </P>

      <H3>6. Retención</H3>
      <P>
        Tus datos se conservan mientras tu cuenta esté activa. Si borras tu cuenta,
        se elimina en 30 días (ventana de recuperación por error de borrado).
        Las notificaciones de la campana se purgan automáticamente a los 90 días.
        Los registros de pagos se conservan el tiempo que exigen las leyes
        fiscales (generalmente 5 años), aunque borres tu cuenta.
      </P>

      <H3>7. Tus derechos ARCO / GDPR</H3>
      <P>Tienes derecho a:</P>
      <ul style={listStyle}>
        <li><strong>Acceso</strong>: obtener copia de tus datos.</li>
        <li><strong>Rectificación</strong>: corregir datos inexactos.</li>
        <li><strong>Cancelación / Supresión</strong>: borrar tus datos.</li>
        <li><strong>Oposición</strong>: oponerte a ciertos usos.</li>
        <li><strong>Portabilidad</strong>: exportar tus datos en formato estructurado.</li>
        <li><strong>Limitación</strong>: restringir ciertos tratamientos.</li>
      </ul>
      <P>
        Ejerce estos derechos escribiendo a <strong>{CONTACT_EMAIL}</strong>. Respondemos
        en un máximo de 20 días hábiles. Puedes acudir al INAI (México) o a tu
        autoridad de protección de datos si consideras que no respetamos tus derechos.
      </P>

      <H3>8. Seguridad</H3>
      <P>
        Usamos cifrado TLS en tránsito, cifrado en reposo (Supabase/Postgres),
        contraseñas con bcrypt y Row-Level Security en todas las tablas. Las
        suscripciones push usan VAPID (ECDH P-256).
      </P>

      <H3>9. Menores</H3>
      <P>
        No recopilamos conscientemente datos de menores de 14 años salvo cuando
        un tutor legal los documenta en su árbol familiar. Si eres tutor y detectas
        que un menor de 14 creó cuenta sin autorización, escríbenos para eliminarla.
      </P>

      <H3>10. Cambios</H3>
      <P>
        Si cambiamos este Aviso de forma sustantiva te lo notificaremos por correo
        y en el app con 15 días de antelación.
      </P>
    </div>
  )
}

function Cookies() {
  return (
    <div>
      <H3>1. ¿Usamos cookies?</H3>
      <P>
        Usamos solo las cookies <strong>estrictamente necesarias</strong> para que
        el servicio funcione. No usamos cookies de publicidad, tracking ni analítica
        de terceros.
      </P>

      <H3>2. Cookies técnicas</H3>
      <ul style={listStyle}>
        <li>
          <strong>sb-auth-token</strong> — mantiene tu sesión iniciada.
          Expira cuando cierras sesión o pasa el tiempo de vida (7 días).
        </li>
        <li>
          <strong>__cf_bm</strong> — Cloudflare bot management de Supabase.
          Se renueva automáticamente, dura máximo 30 minutos.
        </li>
      </ul>

      <H3>3. Local Storage</H3>
      <P>
        Guardamos localmente en tu navegador: preferencia de tema (claro/oscuro),
        último árbol visitado, y el token de invitación mientras completas el signup.
        Nada de esto sale de tu dispositivo.
      </P>

      <H3>4. Service Worker</H3>
      <P>
        Si activas notificaciones push, instalamos un Service Worker (<code>/sw.js</code>)
        que escucha mensajes del servidor y muestra notificaciones. No rastrea tu
        navegación.
      </P>

      <H3>5. Página de pago</H3>
      <P>
        Cuando pagas Familia Plus te llevamos a la página de pago de{' '}
        <strong>Stripe</strong> (checkout.stripe.com). Ahí Stripe usa sus propias
        cookies para procesar el pago de forma segura y prevenir fraudes; esas
        cookies no las controlamos nosotros y solo se usan en esa página.
      </P>

      <H3>6. Cómo las bloqueas</H3>
      <P>
        Puedes bloquear o eliminar cookies desde la configuración de tu navegador.
        Si bloqueas las técnicas, el servicio no funcionará correctamente (no podrás
        mantener sesión).
      </P>
    </div>
  )
}

const H3 = ({ children }: { children: React.ReactNode }) => (
  <h3 style={h3Style}>{children}</h3>
)
const P = ({ children }: { children: React.ReactNode }) => (
  <p style={pStyle}>{children}</p>
)

const overlayStyle: React.CSSProperties = {
  position: 'fixed', inset: 0, zIndex: 10000,
  backgroundColor: 'rgba(10,20,15,0.85)',
  backdropFilter: 'blur(12px)',
  display: 'flex', alignItems: 'center', justifyContent: 'center',
  padding: '16px',
}

const modalStyle: React.CSSProperties = {
  width: 'min(620px, 100%)', maxHeight: '90vh',
  backgroundColor: '#1E2A22', color: '#F5E6C8',
  borderRadius: '20px',
  boxShadow: '0 24px 60px rgba(0,0,0,0.5), 0 0 0 1px rgba(212,175,55,0.3)',
  display: 'flex', flexDirection: 'column',
  overflow: 'hidden',
  fontFamily: 'system-ui, -apple-system, sans-serif',
}

const headerStyle: React.CSSProperties = {
  padding: '18px 24px',
  borderBottom: '1px solid rgba(212,175,55,0.2)',
  display: 'flex', alignItems: 'center', justifyContent: 'space-between',
}

const titleStyle: React.CSSProperties = {
  margin: 0, fontFamily: 'Georgia, serif',
  fontSize: '19px', fontWeight: 700, color: '#D4AF37',
}

const closeButtonStyle: React.CSSProperties = {
  background: 'rgba(255,255,255,0.06)',
  border: '1px solid rgba(212,175,55,0.3)',
  borderRadius: '50%', width: '34px', height: '34px',
  display: 'flex', alignItems: 'center', justifyContent: 'center',
  cursor: 'pointer', color: '#D4AF37',
}

const tabsStyle: React.CSSProperties = {
  display: 'flex', gap: '6px',
  padding: '12px 20px 0',
}

const tabBtnStyle: React.CSSProperties = {
  flex: 1,
  padding: '10px 12px',
  background: 'rgba(255,255,255,0.04)',
  border: '1px solid rgba(212,175,55,0.2)',
  borderRadius: '10px 10px 0 0',
  borderBottom: 'none',
  color: '#F5E6C8', fontSize: '12.5px', fontWeight: 600,
  cursor: 'pointer',
  display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '6px',
}

const tabActiveStyle: React.CSSProperties = {
  background: 'rgba(212,175,55,0.15)',
  borderColor: '#D4AF37',
  color: '#D4AF37',
}

const contentStyle: React.CSSProperties = {
  flex: 1,
  padding: '18px 24px 24px',
  overflowY: 'auto',
  borderTop: '1px solid rgba(212,175,55,0.2)',
}

const updatedStyle: React.CSSProperties = {
  fontSize: '11px', opacity: 0.6, letterSpacing: '0.06em',
  textTransform: 'uppercase', fontWeight: 700,
  margin: '0 0 14px',
}

const h3Style: React.CSSProperties = {
  margin: '18px 0 8px', fontSize: '14px', fontWeight: 700,
  color: '#D4AF37', letterSpacing: '0.02em',
  fontFamily: 'Georgia, serif',
}

const pStyle: React.CSSProperties = {
  margin: '0 0 10px', fontSize: '13.5px', lineHeight: 1.6,
  color: '#F5E6C8', opacity: 0.9,
}

const listStyle: React.CSSProperties = {
  margin: '0 0 12px', paddingLeft: '20px',
  fontSize: '13.5px', lineHeight: 1.65,
  color: '#F5E6C8', opacity: 0.9,
}

const contactBoxStyle: React.CSSProperties = {
  marginTop: '20px',
  padding: '12px 14px',
  backgroundColor: 'rgba(212,175,55,0.08)',
  border: '1px solid rgba(212,175,55,0.25)',
  borderRadius: '10px',
  display: 'flex', alignItems: 'center', gap: '10px',
  color: '#F5E6C8',
}
