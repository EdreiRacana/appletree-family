# Revisión legal pendiente — Términos, Aviso de Privacidad y Cookies

Texto en `apps/web/src/components/TermsModal.tsx` (ventana "Legal" de la app).
Última actualización del texto: 4 de diciembre de 2026. Los comentarios
`ABOGADO:` dentro del archivo señalan cada punto.

## Datos que faltan (aparecen como marcadores en la app)

| Marcador | Dónde se llena | Qué poner |
|---|---|---|
| `[RAZÓN SOCIAL]` | `LEGAL_NAME` | Nombre legal de la persona física o moral que opera la app |
| `[RFC]` | `LEGAL_RFC` | RFC del responsable |
| `[DOMICILIO FISCAL]` | `LEGAL_ADDRESS` | Domicilio para avisos de privacidad y PROFECO |
| `[CIUDAD, ESTADO]` | `JURISDICTION` | Tribunales que conocerán de controversias |
| correo de privacidad | `PRIVACY_EMAIL` | Hoy usa `legal@applefamilytree.com`; cambiar si se crea uno exclusivo. Ese correo debe existir y llegar a alguien |

## Puntos que debe validar un abogado

1. **Aviso de privacidad integral** contra la LFPDPPP vigente (DOF 20-mar-2025) y
   su reglamento: responsable, finalidades primarias/secundarias, mecanismo
   para negarse a las secundarias, ARCO, revocación, transferencias.
2. **Autoridad de datos**: el texto dice "Secretaría Anticorrupción y Buen
   Gobierno" (sustituyó al INAI). Confirmar el nombre vigente.
3. **Transferencias internacionales**: Supabase, Netlify, Resend (EE. UU.) y
   Stripe (EE. UU./Irlanda) se tratan como encargados (remisiones). Confirmar
   que bastan sus contratos estándar (DPA) y si hace falta firmarlos.
4. **Menores**: cuentas desde 14 años (14–17 con permiso de madre/padre/tutor);
   datos de menores subidos por un adulto con consentimiento del tutor.
   Validar edades y la forma de acreditar el consentimiento.
5. **Personas fallecidas**: cualquier familiar puede pedir corrección o retiro.
   Definir qué hacer si los familiares no están de acuerdo.
6. **Reembolsos y cancelación** (LFPC arts. 56 y 76 bis): 10 días naturales con
   reembolso completo si no se usó Plus; mensual sin prorrateo; cobros por
   error siempre; reembolso proporcional si suspendemos una cuenta sin falta
   grave. Son propuestas: confirmar.
7. **Limitación de responsabilidad**: tope = lo pagado en los últimos 12 meses,
   salvo dolo o negligencia grave. Validar frente a la LFPC.
8. **Compromisos de tiempo**: respuesta a reportes y cancelaciones en 5 días
   hábiles; ARCO en 20 + 15 días hábiles; aviso de cambios con 15 días.
9. **Facturación (CFDI)**: el texto dice que se pide en el mismo mes del pago.
10. **Registro de contrato de adhesión ante PROFECO**: revisar si aplica.

## Diferencias entre el texto y la app que conviene arreglar

- **Protección de menores**: hoy solo se ocultan los botones "Chatear" y
  "Enviar saludo" en el menú de la manzana del árbol (escritorio y celular).
  No hay bloqueo en el servidor. Además la edad se calcula contra una fecha
  fija (21-abr-2026) en `HoverMenu.tsx` y `MobileBottomSheet.tsx`, y también se
  trata como menor a toda la "generación 3". El texto describe solo lo que es
  cierto: los botones no aparecen.
- **Edad mínima de 14 años**: el registro no pide fecha de nacimiento ni
  valida la edad.
- **Descarga de datos**: el respaldo ZIP para Plus aún está en desarrollo; el
  texto solo promete la copia por correo a cualquier titular.
