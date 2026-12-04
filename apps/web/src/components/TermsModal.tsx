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
// Familia Plus (plan de pago): Términos §9–§14 conforme a la LFPC (precio
// total en MXN, cobro, cancelación y reembolsos). Privacidad = aviso de
// privacidad integral LFPDPPP (finalidades, ARCO, revocación, transferencias).
// PENDIENTE: llenar LEGAL_NAME / LEGAL_RFC / LEGAL_ADDRESS / JURISDICTION.
// Los comentarios "ABOGADO:" marcan lo que debe validar un abogado; la
// lista completa está en docs/revision-legal.md.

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
const JURISDICTION = '[CIUDAD, ESTADO]'
// Correo para derechos ARCO. Hoy es el mismo legal@; cambiarlo si se crea
// uno exclusivo (p. ej. privacidad@applefamilytree.com).
const PRIVACY_EMAIL = CONTACT_EMAIL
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
              Dudas, reportes, cancelaciones o derechos ARCO:{' '}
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
      {/* ABOGADO: revisar todo este bloque antes de cobrar (LFPC y Código de Comercio, comercio electrónico). */}
      <H3>1. Aceptación</H3>
      <P>
        Al crear una cuenta o usar <strong>{COMPANY_NAME}</strong> (en adelante, el “Servicio”),
        aceptas estos Términos y el Aviso de Privacidad. Si no estás de acuerdo, no
        uses el Servicio.
      </P>

      <H3>2. Qué es el Servicio</H3>
      <P>
        {COMPANY_NAME} es una plataforma privada para que las familias documenten
        su genealogía: crear un árbol familiar, invitar familiares, compartir
        historias, fotos, videos (vía enlace externo), mensajes y eventos. El
        Servicio NO es una red social pública ni comercializa tus datos.
      </P>

      <H3>3. Quién puede tener cuenta</H3>
      <P>
        Debes tener al menos <strong>14 años</strong> para crear una cuenta. Si tienes
        entre 14 y 17 años, necesitas el permiso de tu madre, padre o tutor. Eres
        responsable de cuidar tu contraseña y de lo que se haga con tu cuenta.
      </P>

      <H3>4. Lo que subes: tus fotos, textos y datos</H3>
      <ul style={listStyle}>
        <li>
          <strong>Sigue siendo tuyo.</strong> Conservas la titularidad de todo lo
          que subes. No lo vendemos, no lo usamos para entrenar IA y no lo
          publicamos en internet.
        </li>
        <li>
          <strong>Licencia limitada.</strong> Al subirlo nos das permiso, gratuito y
          revocable, <strong>solo para guardarlo y mostrarlo a las personas con acceso
          a tu árbol</strong> (y, si lo pides, para imprimir tu póster). El permiso
          termina cuando lo borras.
        </li>
        <li>
          <strong>Cada quien responde por lo que sube.</strong> Solo sube fotos y
          textos que sean tuyos o que tengas permiso de usar, y de personas que
          estén de acuerdo en aparecer (o, si son menores, con permiso de su madre,
          padre o tutor).
        </li>
        <li>
          <strong>No está permitido</strong> subir contenido ilegal, difamatorio,
          pornográfico, de odio o violento, datos de otras personas sin su
          consentimiento, ni material que viole derechos de autor.
        </li>
      </ul>

      <H3>5. Niñas, niños y adolescentes en el árbol</H3>
      <P>
        Los datos y fotos de menores de edad los agrega <strong>una persona adulta de
        la familia, con el consentimiento de su madre, padre o tutor</strong>. Quien
        los sube es responsable de contar con ese permiso. La madre, el padre o el
        tutor puede pedir en cualquier momento que se corrija o se quite la
        información o las fotos del menor.
      </P>
      <P>
        Para cuidarlos, cuando la fecha de nacimiento indica que una persona tiene
        menos de 18 años (o se registró como bebé), en el árbol <strong>no aparecen
        los botones para chatear con ella ni para enviarle un saludo</strong>.
        Recomendamos no publicar datos que permitan ubicar a un menor (escuela,
        domicilio, rutinas).
      </P>

      <H3>6. Familiares que ya fallecieron</H3>
      <P>
        El árbol puede incluir a familiares que ya fallecieron. Pedimos subir sus
        datos, fotos e historias <strong>con respeto</strong> y con información
        verdadera. A las personas marcadas como fallecidas no se les puede
        escribir por chat ni enviar saludos. <strong>Cualquier familiar</strong> puede
        pedirnos que se corrija o se retire información de una persona fallecida;
        si hay desacuerdo entre familiares, podemos ocultar ese contenido
        mientras se resuelve.
      </P>

      <H3>7. Cómo reportar o pedir que se retire contenido</H3>
      <P>
        Si algo publicado te afecta a ti, a un menor a tu cargo o a un familiar
        fallecido, o crees que viola estos Términos o tus derechos de autor:
      </P>
      <ol style={olStyle}>
        <li>Primero puedes pedirlo a quien lo subió o al dueño/administrador del árbol, que pueden editarlo o borrarlo.</li>
        <li>
          Si no se resuelve, escribe a <strong>{CONTACT_EMAIL}</strong> con: tu nombre,
          el nombre del árbol, qué contenido es (persona, foto o historia) y por qué
          pides retirarlo.
        </li>
        <li>
          Te respondemos en un máximo de <strong>5 días hábiles</strong>. Si el caso lo
          amerita, ocultamos el contenido mientras lo revisamos y, si viola estos
          Términos o la ley, lo retiramos y podemos suspender la cuenta responsable.
        </li>
      </ol>

      <H3>8. Roles dentro del árbol</H3>
      <ul style={listStyle}>
        <li><strong>Owner</strong>: fundador, control total del árbol.</li>
        <li><strong>Admin</strong>: nombrado por el owner, edita contenido.</li>
        <li><strong>Member</strong>: edita solo su propia manzana (datos personales).</li>
      </ul>

      {/* ABOGADO: validar política de reembolsos y cancelación (LFPC arts. 56 y 76 bis). */}
      <H3>9. Planes: gratis y Familia Plus</H3>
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

      <H3>10. Precios y formas de pago</H3>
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

      <H3>11. Prueba gratis, duración y cancelación</H3>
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

      <H3>12. Qué pasa cuando termina Familia Plus</H3>
      <P>
        Al terminar la prueba, el año pagado o la suscripción mensual, la familia
        regresa al plan gratis. <strong>No se borra nada</strong>: todas las fotos,
        historias y datos ya guardados se conservan y se siguen viendo. Lo único
        que cambia es que no se pueden subir fotos nuevas mientras la familia
        tenga {FREE_PHOTO_LIMIT} o más, y el póster vuelve a tamaño Carta. Si vuelven
        a contratar Plus, todo se desbloquea de inmediato.
      </P>

      <H3>13. Reembolsos</H3>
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

      <H3>14. Quién presta el Servicio</H3>
      <P>
        {COMPANY_NAME} es operado por <strong>{LEGAL_NAME}</strong>, RFC{' '}
        <strong>{LEGAL_RFC}</strong>, con domicilio en <strong>{LEGAL_ADDRESS}</strong>.
        Para dudas, aclaraciones, cancelaciones o reembolsos escribe
        a <strong>{CONTACT_EMAIL}</strong>; respondemos en un máximo de 5 días hábiles.
        Si necesitas factura, pídela al mismo correo dentro del mes en que pagaste.
      </P>

      <H3>15. Borrar tu cuenta y descargar tus datos</H3>
      <P>
        Puedes borrar tu cuenta cuando quieras desde <em>Configuración</em> (te
        pediremos tu contraseña). El borrado es <strong>inmediato</strong>: elimina tu
        acceso, tus notificaciones y tus preferencias, y <strong>desvincula</strong> tu
        manzana del árbol. Tu manzana y lo que compartiste con tu familia pueden
        seguir en el árbol, porque también es la historia de los demás; si quieres
        que se borren tus datos o fotos del árbol, pídelo al dueño del árbol o
        escríbenos y lo atendemos como una solicitud de cancelación (derechos ARCO).
      </P>
      <P>
        Cualquier persona puede pedirnos <strong>una copia de su información</strong>{' '}
        escribiendo a <strong>{CONTACT_EMAIL}</strong>, sin costo y tenga o no
        Familia Plus.
      </P>

      <H3>16. Suspensión y cierre</H3>
      <P>
        Podemos suspender o cerrar una cuenta que viole estos Términos o la ley,
        avisándote el motivo cuando sea posible. Si tu familia tenía Familia Plus
        pagado y la suspensión no se debe a una violación grave, te devolveremos
        la parte proporcional del tiempo no usado.
      </P>

      <H3>17. Limitación de responsabilidad</H3>
      {/* ABOGADO: validar alcance de la limitación frente a la LFPC (no se pueden renunciar derechos del consumidor). */}
      <ul style={listStyle}>
        <li>
          El Servicio se ofrece <em>“tal cual”</em>. Hacemos nuestro mejor esfuerzo
          por la disponibilidad y la seguridad, pero no garantizamos que funcione
          sin interrupciones. Te recomendamos guardar copia de tus fotos más
          importantes.
        </li>
        <li>
          No somos responsables de la exactitud de los datos que capturan las
          familias ni del contenido que sube cada usuario.
        </li>
        <li>
          Salvo dolo o negligencia grave de nuestra parte, nuestra
          responsabilidad total frente a ti se limita a lo que hayas pagado por
          Familia Plus en los 12 meses anteriores. Nada de esto limita los
          derechos que te da la Ley Federal de Protección al Consumidor.
        </li>
      </ul>

      <H3>18. Modificaciones</H3>
      <P>
        Podemos actualizar estos Términos. Te avisaremos por correo o dentro
        del app con al menos 15 días de antelación cuando cambios sean sustantivos.
        Un cambio de precio nunca afecta un periodo que ya pagaste; en el plan
        mensual, si sube el precio te avisaremos antes del siguiente cobro y
        podrás cancelar sin costo.
      </P>

      <H3>19. Ley aplicable y tribunales</H3>
      {/* ABOGADO: confirmar ciudad/estado de los tribunales. */}
      <P>
        Estos Términos se rigen por las leyes de los Estados Unidos Mexicanos.
        Cualquier controversia se someterá a los tribunales competentes de{' '}
        <strong>{JURISDICTION}</strong>, sin perjuicio de tu derecho a acudir a la
        PROFECO como consumidor ni a la autoridad de protección de datos.
      </P>
    </div>
  )
}

function Privacy() {
  return (
    <div>
      {/* ABOGADO: revisar el aviso integral contra la LFPDPPP vigente (DOF 20-mar-2025) y su reglamento. */}
      <P>
        <strong>Aviso de privacidad integral.</strong> Te explicamos, en palabras
        sencillas, qué datos usamos, para qué, con quién los compartimos y cómo
        puedes controlarlos.
      </P>

      <H3>1. Responsable</H3>
      <P>
        El responsable de tus datos personales es <strong>{LEGAL_NAME}</strong>, que
        opera <strong>{COMPANY_NAME}</strong>, con domicilio en{' '}
        <strong>{LEGAL_ADDRESS}</strong>. Para todo lo relacionado con tus datos
        escríbenos a <strong>{PRIVACY_EMAIL}</strong>.
      </P>

      <H3>2. Datos que usamos</H3>
      <ul style={listStyle}>
        <li><strong>Cuenta</strong>: correo, contraseña (cifrada) y nombre.</li>
        <li><strong>Perfil familiar</strong>: nombre completo, fechas de nacimiento y, en su caso, de fallecimiento, fotos, relaciones familiares, biografía, ocupación y lugar de nacimiento.</li>
        <li><strong>Contenido</strong>: mensajes de chat, historias, comentarios, eventos y mensajes del Buzón.</li>
        <li><strong>Técnicos</strong>: dirección IP, navegador y fechas de inicio de sesión.</li>
        <li><strong>Notificaciones push</strong>: datos técnicos de tu navegador, solo si las activas.</li>
        <li>
          <strong>Pago (solo si contratas Familia Plus)</strong>: plan elegido, monto,
          fecha, estado del pago y los identificadores que nos da Stripe. <strong>No
          recibimos ni guardamos el número de tu tarjeta</strong>.
        </li>
      </ul>
      <P>
        No te pedimos datos sensibles (salud, religión, origen étnico, etc.). Si tú
        decides escribirlos en una biografía o historia, solo los verá tu familia;
        te pedimos pensarlo antes de hacerlo.
      </P>

      <H3>3. Datos de otras personas: familiares, menores y fallecidos</H3>
      <P>
        Un árbol incluye datos de otras personas. Quien agrega a un familiar
        declara que cuenta con su permiso; en el caso de <strong>menores de edad</strong>,
        con el consentimiento de su madre, padre o tutor; y en el de personas{' '}
        <strong>fallecidas</strong>, lo hace con respeto como parte de la historia
        familiar. Cualquier persona que aparezca en un árbol (o la madre, el padre
        o tutor de un menor, o un familiar de una persona fallecida) puede pedirnos
        corregir o retirar su información, aunque no tenga cuenta.
      </P>

      <H3>4. Para qué usamos tus datos</H3>
      <P><strong>Finalidades necesarias</strong> (sin ellas no podemos darte el Servicio):</P>
      <ul style={listStyle}>
        <li>Crear tu cuenta y mostrar el árbol, mensajes, historias y eventos a tu familia.</li>
        <li>Enviar invitaciones y los avisos indispensables del Servicio.</li>
        <li>Cobrar Familia Plus, activarlo para tu familia, atender reembolsos y emitir facturas.</li>
        <li>Seguridad: prevenir fraude, abuso y pérdida de datos.</li>
        <li>Cumplir obligaciones legales y fiscales.</li>
      </ul>
      <P><strong>Finalidades opcionales</strong> (puedes decir que no y el Servicio sigue funcionando):</P>
      <ul style={listStyle}>
        <li>El <strong>resumen semanal</strong> por correo de los domingos.</li>
        <li>Notificaciones push en tu navegador o celular.</li>
        <li>Avisos de novedades y mejoras de {COMPANY_NAME}.</li>
      </ul>
      <P>
        Para negarte a las opcionales: apágalas en <em>Configuración →
        Notificaciones</em>, usa el enlace “darte de baja” de cada correo o escribe
        a <strong>{PRIVACY_EMAIL}</strong>. <strong>Nunca</strong> usamos tus datos para
        publicidad, para venderlos ni para entrenar inteligencia artificial.
      </P>

      <H3>5. Con quién compartimos datos (y transferencia internacional)</H3>
      <P>
        Usamos proveedores que guardan o procesan datos <strong>por cuenta nuestra</strong>{' '}
        y solo para darte el Servicio. Algunos están <strong>fuera de México</strong>,
        principalmente en Estados Unidos:
      </P>
      <ul style={listStyle}>
        <li><strong>Supabase</strong> — base de datos, inicio de sesión y fotos. Servidores en EE. UU.</li>
        <li><strong>Netlify</strong> — hospedaje del sitio. EE. UU.</li>
        <li>
          <strong>Resend</strong> — envío de correos (invitaciones y resumen semanal). EE. UU.
          Puedes dejar de recibir el resumen con el enlace “darte de baja” de cada
          correo o en <em>Configuración → Notificaciones</em>.
        </li>
        <li>
          <strong>Stripe</strong> — procesa los pagos de Familia Plus. EE. UU./Irlanda.
          Le compartimos tu correo, el plan, el monto y un identificador interno de
          tu familia. Los datos de tarjeta, o tu nombre para la ficha de OXXO, los
          capturas directamente en la página de Stripe, que los trata conforme a
          su propio{' '}
          <a href="https://stripe.com/mx/privacy" target="_blank" rel="noopener noreferrer" style={{ color: '#D4AF37' }}>aviso de privacidad</a>.
        </li>
      </ul>
      {/* ABOGADO: confirmar que bastan los contratos estándar (DPA) de cada proveedor como cláusulas de protección. */}
      <P>
        Estos proveedores están obligados por contrato a proteger tus datos y a
        no usarlos para otros fines. Fuera de ellos, solo compartiríamos datos
        con autoridades cuando una ley o una orden judicial nos obligue. No
        vendemos ni cedemos tus datos a nadie.
      </P>

      <H3>6. Cuánto tiempo los guardamos</H3>
      <P>
        Mientras tu cuenta esté activa. Si borras tu cuenta, tu acceso y tus datos
        de cuenta se eliminan de inmediato; la información que forma parte del
        árbol familiar se conserva para tu familia salvo que pidas su
        cancelación. Las notificaciones de la campana se borran solas a los 90
        días. Los registros de pagos se conservan el tiempo que exigen las leyes
        fiscales (generalmente 5 años).
      </P>

      <H3>7. Tus derechos ARCO</H3>
      <ul style={listStyle}>
        <li><strong>Acceso</strong>: saber qué datos tenemos y pedir una copia.</li>
        <li><strong>Rectificación</strong>: corregir datos inexactos.</li>
        <li><strong>Cancelación</strong>: pedir que se borren.</li>
        <li><strong>Oposición</strong>: pedir que no los usemos para algún fin.</li>
      </ul>
      <P><strong>Cómo ejercerlos:</strong> escribe a <strong>{PRIVACY_EMAIL}</strong> con:</P>
      <ol style={olStyle}>
        <li>Tu nombre y el correo de tu cuenta (si tienes).</li>
        <li>Una identificación oficial, o la de tu representante y el documento que lo acredite (por ejemplo, si eres madre, padre o tutor de un menor).</li>
        <li>Qué derecho quieres ejercer y sobre qué datos (árbol, persona, foto).</li>
      </ol>
      <P>
        Te respondemos en un máximo de <strong>20 días hábiles</strong> y, si procede,
        lo hacemos efectivo dentro de los <strong>15 días hábiles</strong> siguientes. Es
        gratis. La copia de tus datos te la enviamos en un formato que puedas
        abrir (por ejemplo, archivos de fotos y una hoja de datos), aunque tu
        familia no tenga Familia Plus.
      </P>

      <H3>8. Retirar tu consentimiento y limitar el uso</H3>
      <P>
        Puedes retirar en cualquier momento el permiso que nos diste, por el
        mismo correo y con los mismos requisitos. Para las finalidades opcionales
        basta con apagarlas en <em>Configuración → Notificaciones</em>. Si retiras
        el permiso para las finalidades necesarias, ya no podremos darte el
        Servicio y tendrás que borrar tu cuenta.
      </P>

      <H3>9. Seguridad</H3>
      <P>
        Usamos cifrado en tránsito (TLS) y en reposo, contraseñas cifradas y reglas
        de acceso en la base de datos para que cada familia solo vea su propio
        árbol. Si ocurriera una falla de seguridad que te afecte, te avisaremos.
      </P>

      <H3>10. Personas en la Unión Europea (GDPR)</H3>
      <P>
        Si vives en la UE, tratamos tus datos para cumplir el contrato (el
        Servicio y el cobro), con tu consentimiento (opcionales) y por interés
        legítimo (seguridad). Además de los derechos anteriores tienes derecho a
        la portabilidad y a la limitación del tratamiento.
      </P>

      <H3>11. Cookies</H3>
      <P>
        Solo usamos las necesarias para iniciar sesión, sin rastreo ni publicidad.
        El detalle está en la pestaña <strong>Cookies</strong>.
      </P>

      <H3>12. Cambios a este aviso y quejas</H3>
      {/* ABOGADO: confirmar el nombre de la autoridad vigente tras la extinción del INAI. */}
      <P>
        Si cambiamos este aviso de forma importante te avisaremos por correo y en
        la app con 15 días de anticipación. Si crees que no respetamos tus
        derechos, puedes acudir a la autoridad de protección de datos personales
        (actualmente la Secretaría Anticorrupción y Buen Gobierno) o, si vives
        en la UE, a la de tu país.
      </P>
    </div>
  )
}

function Cookies() {
  return (
    <div>
      <H3>1. Resumen</H3>
      <P>
        Usamos solo lo <strong>estrictamente necesario</strong> para que inicies sesión y
        la app funcione. <strong>No usamos</strong> cookies de publicidad, herramientas de
        analítica ni rastreo de terceros (como Google Analytics o el píxel de
        Facebook). Por eso no te mostramos un aviso para aceptar cookies.
      </P>

      <H3>2. Cookies de sesión</H3>
      <ul style={listStyle}>
        <li>
          <strong>sb-…-auth-token</strong> — mantiene tu sesión iniciada. Se borra
          al cerrar sesión o cuando la sesión caduca.
        </li>
        <li>
          <strong>__cf_bm</strong> — puede ponerla Cloudflare, que protege a nuestro
          proveedor Supabase contra bots. Dura máximo 30 minutos.
        </li>
      </ul>

      <H3>3. Almacenamiento en tu navegador</H3>
      <P>
        Guardamos en tu navegador (no en cookies) algunas preferencias: tema claro
        u oscuro, el último árbol que abriste, cómo prefieres ver el árbol, si ya
        viste el tutorial, tu nombre para mostrar y la invitación mientras
        terminas de registrarte. Nada de esto se usa para rastrearte.
      </P>

      <H3>4. Service Worker</H3>
      <P>
        Si activas notificaciones push, instalamos un Service Worker (<code>/sw.js</code>)
        que recibe los avisos del servidor y los muestra. No rastrea tu navegación.
      </P>

      <H3>5. Tipografías de Google</H3>
      <P>
        Las letras de la app se descargan de <strong>Google Fonts</strong>. Para
        enviarlas, Google recibe la dirección IP de tu navegador; no ponemos
        cookies de Google ni le compartimos ningún otro dato.
      </P>

      <H3>6. Página de pago</H3>
      <P>
        Cuando pagas Familia Plus te llevamos a la página de pago de{' '}
        <strong>Stripe</strong> (checkout.stripe.com). Ahí Stripe usa sus propias
        cookies para procesar el pago de forma segura y prevenir fraudes; esas
        cookies no las controlamos nosotros y solo se usan en esa página.
      </P>

      <H3>7. Cómo bloquearlas</H3>
      <P>
        Puedes bloquear o borrar cookies desde la configuración de tu navegador.
        Si bloqueas las de sesión, no podrás mantener la sesión iniciada.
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
  margin: '0 0 12px', paddingLeft: '20px', listStyleType: 'disc',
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

const olStyle: React.CSSProperties = { ...listStyle, listStyleType: 'decimal' }
