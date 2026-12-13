/**
 * Contenido de la guía del sistema. Se usa en dos lugares:
 * - la ayuda corta de cada pantalla (barra "Cómo se usa esta pantalla"), que busca la sección por la ruta;
 * - la página /guia, con todo el manual, casos de uso, preguntas frecuentes y glosario.
 * Sin dependencias de servidor: lo importan componentes de cliente.
 */
import type { Permiso } from './permisos'

/** Quién usa la sección: alguno de estos permisos. Sin lista = todo el personal. */
export type Acceso = Permiso[]

export type SeccionGuia = {
  id: string
  grupo: string
  titulo: string
  /** Rutas donde aparece la ayuda. `*` es un tramo cualquiera (un número de venta, por ejemplo). */
  rutas: string[]
  acceso?: Acceso
  /** Quién la usa, en palabras. */
  quien: string
  resumen: string
  pasos?: string[]
  consejos?: string[]
  /** "Si pasa esto → hacé esto". */
  problemas?: [string, string][]
  /** Otras secciones relacionadas (ids). */
  ver?: string[]
}

export const GRUPOS = ['Empezar', 'Ventas y caja', 'Mercadería', 'Compras y gastos', 'Administración', 'Configuración'] as const

export const SECCIONES: SeccionGuia[] = [
  // ── Empezar ─────────────────────────────────────────────────────────────
  {
    id: 'primer-ingreso',
    grupo: 'Empezar',
    titulo: 'Entrar por primera vez',
    rutas: ['/activar', '/login'],
    quien: 'Todo el personal.',
    resumen:
      'Cada persona entra con su usuario y su contraseña. La primera vez (o si se olvidó la contraseña) entra con el código de acceso que le da Administración y crea su propia contraseña.',
    pasos: [
      'Pedile a Administración tu usuario y tu código de acceso (8 letras y números, por ejemplo K7QM-3XPA). Vence en 7 días.',
      'En la pantalla de entrada tocá «Entrá con tu código de acceso».',
      'Escribí tu usuario, el código y tu contraseña nueva dos veces (al menos 6 caracteres).',
      'Listo: desde ahora entrás con usuario y contraseña.',
    ],
    consejos: [
      'La contraseña es personal: todo lo que hacés queda registrado con tu nombre.',
      'Si usás una PC compartida, tocá «Salir» (abajo del menú) al terminar el turno.',
    ],
    problemas: [
      ['Me olvidé la contraseña', 'Pedile a Administración un código de acceso nuevo desde «Personal y permisos» y creá otra.'],
      ['Dice que el código venció o no sirve', 'Los códigos vencen a los 7 días. Pedí uno nuevo.'],
    ],
  },
  {
    id: 'inicio',
    grupo: 'Empezar',
    titulo: 'Inicio',
    rutas: ['/'],
    quien: 'Todo el personal.',
    resumen: 'El resumen del día: lo vendido hoy, tu caja, los productos que quedaron en el mínimo y los accesos rápidos (vender, presupuesto, ingresar mercadería, etiquetas).',
    pasos: [
      'Mirá los avisos de arriba: cajas abiertas de días anteriores o ventas hechas sin conexión que falta subir.',
      'Con el lector, en «Consulta rápida» escaneás un producto y ves su precio y stock sin entrar a Vender.',
      'Tocá cualquier tarjeta para ir directo a resolverlo.',
    ],
    consejos: ['Arrancá el día acá: en un vistazo sabés qué hay que hacer antes de abrir la caja.'],
  },
  {
    id: 'menu',
    grupo: 'Empezar',
    titulo: 'El menú y los avisos',
    rutas: [],
    quien: 'Todo el personal.',
    resumen:
      'Cada persona ve solo lo que su rol le permite. Si falta una opción que necesitás, no es un error: pedile a Administración que te dé ese permiso.',
    pasos: [
      'En la computadora el menú está a la izquierda; en el celular, abajo (tocá «Más» para ver todo).',
      'Abajo del menú está tu nombre, tu rol y tu sucursal, el botón «Salir» y el selector de tema (claro u oscuro).',
    ],
    consejos: ['En cada pantalla, la barra «Cómo se usa esta pantalla» explica lo básico. Se puede abrir y cerrar cuando quieras.'],
  },

  // ── Ventas y caja ───────────────────────────────────────────────────────
  {
    id: 'vender',
    grupo: 'Ventas y caja',
    titulo: 'Vender (la caja)',
    rutas: ['/vender'],
    acceso: ['vender'],
    quien: 'Quien atiende la caja.',
    resumen:
      'El punto de venta: escaneás con el lector o buscás por nombre, cobrás y sale el ticket. Funciona aunque se corte internet: el catálogo queda guardado en la computadora y las ventas se suben solas cuando vuelve la conexión.',
    pasos: [
      'Si es la primera venta del día, abrí la caja con el efectivo que hay para dar cambio.',
      'Escaneá el código de barras (sirve cualquiera de los códigos que tenga el producto) o escribí el nombre y elegí. Cada lectura suma una unidad.',
      'Cada talle y color tiene su código: escaneá la etiqueta de la prenda y entra la variante justa.',
      'Lo que no tiene etiqueta se cobra con «VARIOS»: escribí el importe en la línea y apretá Enter para seguir escaneando.',
      'Si corresponde, poné un descuento en la línea o un descuento general (hasta el tope de tu rol).',
      'También podés tocar el producto en los botones de la derecha (por grupo, o en «Más vendidos»).',
      'Tocá «Cobrar» o apretá F10 (o F2). Elegí el medio de pago (con «+ Pagar con dos medios» se combinan) y confirmá.',
      'Al terminar, tocá «Ticket» para imprimirlo o mandáselo por WhatsApp.',
    ],
    consejos: [
      'Atajos: F10 cobrar, F4 cantidad, F6 descuento, Supr eliminar, F7 cliente, F8 cambio, F9 cancelar la venta, F3 volver al lector. Con ↑ ↓ elegís el renglón y con + y − cambiás la cantidad.',
      'Para cargar varias unidades de una: escribí la cantidad y un asterisco antes de escanear (por ejemplo 3* y pasás el código).',
      'Arriba dice si hay conexión y cuántos productos tiene guardados la computadora.',
      'Para tenerlo como programa en la PC (con ícono en el escritorio): «Descargar en esta PC».',
      'Desde un presupuesto, «Cobrar en la caja» pasa todos sus productos al carrito.',
      'Para vender a cuenta (fiado) o usar saldo a favor, primero elegí el cliente.',
    ],
    problemas: [
      ['El código no aparece', 'Probá buscar por nombre. Si el producto no existe, pedí que lo carguen en Productos; si no tiene código, imprimile una etiqueta.'],
      ['No me deja poner ese descuento', 'Superaste el tope de tu rol. Pedí autorización a quien tenga «Descuentos sin tope» o a Administración.'],
      ['Me pide abrir la caja', 'Poné el efectivo inicial y abrila. Si te quedó abierta la de otro día, cerrala en Caja.'],
      ['Se cortó internet', 'Seguí vendiendo. Ver «Vender sin conexión».'],
    ],
    ver: ['sin-conexion', 'caja', 'cambios', 'presupuestos'],
  },
  {
    id: 'sin-conexion',
    grupo: 'Ventas y caja',
    titulo: 'Vender sin conexión',
    rutas: ['/descargar'],
    acceso: ['vender'],
    quien: 'Quien atiende la caja.',
    resumen:
      'Si se corta internet, la caja sigue andando: busca en el catálogo guardado en la computadora, cobra, imprime el ticket y guarda la venta. Cuando vuelve la conexión, las ventas se suben solas, con su hora real y en tu caja.',
    pasos: [
      'Instalá el sistema como app en la PC de la caja (en Chrome: menú ⋮ → «Instalar Vito Store» o el ícono de instalar en la barra de direcciones). Abrila una vez con internet, con la caja abierta.',
      'Si se corta internet, seguí escaneando y cobrando como siempre. Arriba aparece «Sin internet».',
      'El ticket sale con un número tipo SC-250105-001 y la leyenda «no válido como factura».',
      'Cuando vuelve la conexión, el aviso muestra «Subiendo…» y después desaparece. Las ventas quedan en Ventas y en tu caja.',
    ],
    consejos: [
      'Sin internet se vende a consumidor final: clientes, cuenta corriente y cambios de producto vuelven con la conexión.',
      'No borres los datos del navegador ni cierres sesión con ventas pendientes: están guardadas en esa computadora.',
    ],
    problemas: [
      ['Dice «Sin catálogo guardado»', 'La computadora nunca bajó el catálogo. Conectate un momento (aunque sea con los datos del celular) y abrí Vender.'],
      ['Una venta no se pudo subir', 'El aviso dice el motivo. Tocá «Subir ahora»; si sigue, avisá a Administración con el número SC.'],
    ],
    ver: ['vender', 'caja'],
  },
  {
    id: 'cambios',
    grupo: 'Ventas y caja',
    titulo: 'Cambio de producto',
    rutas: [],
    acceso: ['vender'],
    quien: 'Vendedores.',
    resumen:
      'Cuando el cliente trae algo para cambiarlo por otra cosa. El sistema toma lo devuelto como parte de pago y calcula la diferencia.',
    pasos: [
      'En Vender tocá «Cambio de producto».',
      'Escaneá el ticket de cambio o escribí el número de venta.',
      'Marcá qué trae y cuántas unidades, y tocá «Usar en el cambio».',
      'Escaneá lo que se lleva. Si sale más caro, cobrá la diferencia; si sale más barato, elegís devolverle efectivo o dejarlo a favor (si hay cliente cargado).',
    ],
    consejos: ['Lo devuelto vuelve al stock de tu local automáticamente.'],
    ver: ['vender', 'devoluciones'],
  },
  {
    id: 'caja',
    grupo: 'Ventas y caja',
    titulo: 'Caja',
    rutas: ['/caja', '/caja/*'],
    acceso: ['vender'],
    quien: 'Vendedores (su caja). Administración ve todas.',
    resumen:
      'Cada persona abre su caja al empezar y la cierra al terminar. La caja suma el efectivo de las ventas y resta devoluciones, gastos y retiros, para que al cerrar sepas cuánto tiene que haber.',
    pasos: [
      'Abrir: en Vender, poné el efectivo inicial (lo que hay para dar cambio).',
      'Durante el día: si sacás o ponés plata que no es una venta, cargalo como «Ingreso o retiro de efectivo».',
      'Cerrar: contá los billetes, escribí el «Efectivo contado» y tocá «Cerrar caja».',
      'El sistema muestra si cerró justo, sobró o faltó.',
    ],
    consejos: [
      'Una caja cerrada no se reabre: cerrala solo cuando terminaste de vender.',
      'Los pagos con tarjeta y transferencia figuran en el resumen pero no en el efectivo que tiene que haber.',
    ],
    problemas: [
      ['Me quedó abierta la caja de ayer', 'Entrá a Caja, abrí la de ayer y cerrala con lo que contaste. Después abrí la de hoy.'],
      ['Me falta plata al cerrar', 'Revisá en el detalle de la caja si hubo una devolución en efectivo, un gasto o un retiro sin cargar.'],
    ],
    ver: ['gastos'],
  },
  {
    id: 'ventas',
    grupo: 'Ventas y caja',
    titulo: 'Ventas, devoluciones y anulaciones',
    rutas: ['/ventas', '/ventas/*'],
    acceso: ['vender', 'anular_ventas'],
    quien: 'Quien atiende la caja. Administración: corregir o anular por número de venta.',
    resumen:
      'El listado de ventas. En cada venta podés reimprimir el ticket, registrar una devolución, marcar como retirada una venta apartada o anularla.',
    pasos: [
      'Buscá la venta por número (está en el ticket) o por fecha.',
      'Abrila para ver el detalle, los pagos y los comprobantes. Desde ahí reimprimís el ticket o el ticket de cambio.',
      'Devolución: «Devolver», elegí qué se devuelve y si la plata sale de tu caja o queda a favor del cliente.',
      'Anular (con permiso): anula la venta completa, devuelve el stock y descuenta la plata de la caja.',
    ],
    consejos: [
    ],
    ver: ['cambios'],
  },
  {
    id: 'devoluciones',
    grupo: 'Ventas y caja',
    titulo: 'Devolución de dinero',
    rutas: [],
    acceso: ['vender'],
    quien: 'Vendedores.',
    resumen: 'Cuando el cliente devuelve algo y no se lleva otra cosa. Si se lleva otra cosa, usá «Cambio de producto».',
    pasos: [
      'Abrí la venta en Ventas (número del ticket).',
      'Tocá «Devolver» y marcá los productos y cantidades.',
      'Elegí: la plata sale de tu caja, o queda como saldo a favor del cliente.',
    ],
    ver: ['ventas', 'cambios'],
  },
  {
    id: 'presupuestos',
    grupo: 'Ventas y caja',
    titulo: 'Presupuestos',
    rutas: ['/presupuestos', '/presupuestos/nuevo', '/presupuestos/*'],
    acceso: ['vender'],
    quien: 'Quien atiende.',
    resumen:
      'Cotizá un pedido con el logo y los datos de Vito Store, y mandalo por WhatsApp o imprimilo. Guardarlo no toca el stock ni la caja.',
    pasos: [
      'Tocá «Nuevo presupuesto» y elegí la clienta si está cargada.',
      'Escaneá o buscá cada prenda. Lo que el local no tiene cargado se agrega «a mano» con su precio.',
      'Poné descuentos si hace falta, una nota y hasta cuándo vale.',
      'Guardalo: se ve listo para imprimir o guardar en PDF, y con «WhatsApp» se manda la lista con precios y el total.',
      'Cuando vuelven a comprar: «Cobrar en la caja» pasa los productos al carrito de Vender.',
    ],
    consejos: ['La validez y el texto al pie se cambian en Ajustes del negocio.'],
    ver: ['vender'],
  },
  {
    id: 'clientes',
    grupo: 'Ventas y caja',
    titulo: 'Clientes y cuenta corriente',
    rutas: ['/clientes', '/clientes/nueva', '/clientes/*'],
    acceso: ['clientes'],
    quien: 'Quien tenga el permiso «Clientes y cuenta corriente».',
    resumen:
      'La ficha de cada cliente con sus compras y su cuenta corriente: lo que debe y lo que tiene a favor. Hace falta para vender a cuenta y dejar señas.',
    pasos: [
      'Nuevo cliente: con el nombre alcanza; sumá el WhatsApp para mandarle el presupuesto o el ticket.',
      'En la ficha ves su saldo, sus compras y sus pagos.',
      'Cobrar una deuda o dejar una seña: «Suma a su favor». Cargarle algo: «Suma a lo que debe».',
      'Límite de cuenta corriente: hasta cuánto puede quedar debiendo (lo pone quien tenga «Límites de crédito y saldos»).',
    ],
    ver: ['vender'],
  },


  // ── Mercadería ──────────────────────────────────────────────────────────
  {
    id: 'productos',
    grupo: 'Mercadería',
    titulo: 'Productos',
    rutas: ['/productos', '/productos/nuevo', '/productos/*'],
    quien: 'Todos los ven; crearlos y cambiar precios, con el permiso «Productos, precios y categorías».',
    resumen: 'El catálogo con precios, códigos de barras (puede tener varios), categoría y stock. Un producto puede ser «servicio» (no lleva stock) o de «importe en la caja».',
    pasos: [
      'Buscá por nombre o código (también escaneando), o filtrá por categoría y por «Stock bajo».',
      'Abrí un producto para ver el stock en cada depósito, sus movimientos y sus precios.',
      '«Nuevo producto» para uno suelto; «Nuevo producto con variantes» para lo que viene en varios talles o colores (conjuntos, corpiños, bombachas).',
    ],
    consejos: [
      'El stock se carga después, con un ingreso de mercadería (o trayéndolo de la web).',
      'Stock mínimo: cuando queda eso o menos, aparece en Inicio para reponer.',
      'Si el producto no tiene precio de transferencia o efectivo propio, se calcula con el % de Ajustes del negocio.',
    ],
    ver: ['variantes', 'precios', 'etiquetas'],
  },
  {
    id: 'variantes',
    grupo: 'Mercadería',
    titulo: 'Productos con variantes (talle y color)',
    rutas: ['/articulos/nuevo', '/articulos/*'],
    acceso: ['productos'],
    quien: 'Quien carga productos.',
    resumen: 'Cargás el artículo una sola vez (por ejemplo «Conjunto encaje Passion») y el sistema crea cada talle y color con su código y su stock.',
    pasos: [
      'Nombre del artículo, sin talle ni color.',
      'Elegí los talles (de las listas sugeridas o escribiendo nuevos) y los colores.',
      'Poné el precio y el costo para todas; después se puede cambiar alguna en particular.',
    ],
    consejos: ['Al cambiar el nombre del artículo se renombran todas las variantes.'],
  },
  {
    id: 'ingreso',
    grupo: 'Mercadería',
    titulo: 'Ingreso de mercadería',
    rutas: ['/mercaderia/ingreso'],
    acceso: ['ingreso'],
    quien: 'Depósito y quien tenga «Ingreso de mercadería».',
    resumen: 'Cargar la mercadería que llega (de un proveedor o de donde sea) a un depósito. Suma stock.',
    pasos: ['Elegí el depósito.', 'Escaneá cada unidad o escribí la cantidad.', 'Revisá la lista y confirmá.'],
    consejos: ['Si viene con factura de proveedor, cargala en Compras: además de sumar stock, actualiza costos y la cuenta del proveedor.'],
    ver: ['compras'],
  },
  {
    id: 'transferencias',
    grupo: 'Mercadería',
    titulo: 'Transferencias directas',
    rutas: ['/mercaderia/transferencia'],
    acceso: ['transferencias'],
    quien: 'Supervisión y Administración.',
    resumen: 'Mover stock de un depósito a otro al instante, sin envío ni conteo. Para correcciones o movimientos internos.',
    pasos: ['Elegí depósito de origen y de destino.', 'Agregá productos y cantidades.', 'Confirmá: el stock se mueve en el momento.'],
  },
  {
    id: 'ajustes-stock',
    grupo: 'Mercadería',
    titulo: 'Ajustes de stock',
    rutas: ['/mercaderia/ajuste'],
    acceso: ['ajustes_stock'],
    quien: 'Quien tenga «Ajustes de stock».',
    resumen: 'Corregir el stock después de un recuento, una rotura o una pérdida. Queda registrado con el motivo.',
    pasos: [
      'Elegí el depósito y el motivo: Recuento, Rotura, Pérdida o robo, u Otro.',
      'Recuento: poné lo que contaste y el sistema calcula la diferencia. Rotura o pérdida: poné cuántas descontar. Otro: la diferencia (negativa para restar).',
      'Revisá y confirmá. Queda en Movimientos con el motivo y tu nombre.',
    ],
    consejos: ['Después de traer los productos de la web, contá con el lector los que tienen varios talles o colores: quedan en 0 hasta el recuento.'],
  },
  {
    id: 'movimientos',
    grupo: 'Mercadería',
    titulo: 'Movimientos de mercadería',
    rutas: ['/mercaderia', '/mercaderia/*'],
    quien: 'Todo el personal.',
    resumen: 'El historial de todo lo que entró y salió del stock: ventas, ingresos, ajustes, devoluciones. Sirve para saber por qué un número no cierra.',
    pasos: ['Filtrá por tipo de movimiento o fechas.', 'Cada fila muestra el depósito, las unidades y quién lo hizo.'],
  },
  {
    id: 'etiquetas',
    grupo: 'Mercadería',
    titulo: 'Etiquetas',
    rutas: ['/etiquetas'],
    quien: 'Todo el personal.',
    resumen: 'Imprimir etiquetas con código de barras, nombre y precio. Para productos que no traen código o para remarcar precios.',
    pasos: ['Agregá los productos y cuántas etiquetas de cada uno.', 'Elegí el ancho del papel.', 'Imprimí con escala 100 % y sin márgenes extra.'],
  },

  // ── Compras y gastos ────────────────────────────────────────────────────
  {
    id: 'compras',
    grupo: 'Compras y gastos',
    titulo: 'Compras y proveedores',
    rutas: ['/compras', '/compras/nueva', '/compras/*', '/proveedores', '/proveedores/nuevo', '/proveedores/*'],
    acceso: ['compras'],
    quien: 'Administración y quien tenga «Compras y proveedores».',
    resumen: 'Cargar la factura del proveedor: la mercadería entra al stock, se actualizan los costos y queda la deuda en su cuenta corriente.',
    pasos: [
      'Elegí el proveedor y el depósito donde entra.',
      'Escaneá cada producto o cargá por talle y color. El costo viene con el último que pagaste: corregilo si cambió.',
      'Poné percepciones y el total de la factura.',
      'Si pagaste una parte, poné cuánto: el resto queda en la cuenta del proveedor.',
    ],
    consejos: ['Con costos al día, los reportes de margen y el valor del stock son reales.'],
  },
  {
    id: 'gastos',
    grupo: 'Compras y gastos',
    titulo: 'Gastos',
    rutas: ['/gastos'],
    quien: 'Vendedores: gastos pagados con su caja. Administración: todos los gastos.',
    resumen: 'Registrar lo que se paga (limpieza, flete, comida, servicios). Si sale de la caja, se descuenta del efectivo.',
    pasos: [
      'Elegí la categoría, el importe y una descripción.',
      'Marcá «Sale de mi caja» si lo pagaste con la plata de la caja (tenés que tener la caja abierta).',
      'Guardá. Administración puede anularlo si se cargó mal.',
    ],
    ver: ['caja'],
  },

  // ── Administración ──────────────────────────────────────────────────────
  {
    id: 'reportes',
    grupo: 'Administración',
    titulo: 'Reportes',
    rutas: ['/reportes'],
    acceso: ['reportes'],
    quien: 'Administración y quien tenga «Reportes y comprobantes».',
    resumen: 'Ventas por día, por vendedor y por medio de pago, más vendidos, ticket promedio, productos sin ventas y valor del stock (a costo y a precio de venta). Todo se baja a Excel.',
    pasos: ['Elegí el período.', 'Revisá cada bloque y bajá el Excel si necesitás el detalle.'],
  },
  {
    id: 'comprobantes',
    grupo: 'Administración',
    titulo: 'Comprobantes',
    rutas: ['/comprobantes'],
    acceso: ['reportes'],
    quien: 'Administración.',
    resumen: 'Facturas y notas de crédito emitidas en ARCA. Las notas de crédito restan en los totales.',
    pasos: ['Filtrá por fechas, punto de venta y ambiente (producción, homologación o simulación).', 'Abrí un comprobante para reimprimirlo.'],
  },
  {
    id: 'precios',
    grupo: 'Administración',
    titulo: 'Actualizar precios',
    rutas: ['/precios'],
    acceso: ['productos'],
    quien: 'Quien tenga «Productos, precios y categorías».',
    resumen: 'Subir o bajar los precios de venta por porcentaje, de una categoría o de todo. Antes de aplicar ves cómo quedan.',
    pasos: [
      'Elegí la categoría (o todas) y el porcentaje. Negativo para bajar (por ejemplo -10).',
      'Elegí el redondeo ($100, $500, $1.000 o sin redondear).',
      'Revisá la vista previa y aplicá. Abajo queda el historial de cambios.',
    ],
    consejos: ['Después de un aumento, imprimí etiquetas nuevas para la vidriera.'],
  },
  {
    id: 'categorias',
    grupo: 'Administración',
    titulo: 'Categorías',
    rutas: ['/categorias'],
    acceso: ['productos'],
    quien: 'Quien tenga «Productos, precios y categorías».',
    resumen: 'Agrupan los productos para buscarlos, filtrarlos, subir precios por grupo y ver reportes.',
  },
  {
    id: 'solicitudes',
    grupo: 'Administración',
    titulo: 'Ayuda y solicitudes',
    rutas: ['/solicitudes'],
    quien: 'Todo el personal pide; Administración responde.',
    resumen: 'Para pedir ayuda, un informe o sugerir una mejora al sistema. Queda registrado y ves la respuesta acá mismo.',
    pasos: ['Elegí el tipo (ayuda, informe o mejora).', 'Poné un asunto corto y el detalle: qué querías hacer, qué pasó y en qué pantalla.', 'Revisá acá la respuesta.'],
  },

  // ── Configuración ───────────────────────────────────────────────────────
  {
    id: 'personal',
    grupo: 'Configuración',
    titulo: 'Personal, roles y permisos',
    rutas: ['/usuarios'],
    acceso: ['personal'],
    quien: 'Administración.',
    resumen:
      'Quién trabaja en Vito Store, con qué rol y qué puede hacer. Cada rol tiene permisos y topes de descuento; a una persona se le pueden dar permisos extra o quitar algunos sin crear otro rol.',
    pasos: [
      '«Sumar a alguien»: nombre, usuario, rol y dónde trabaja. Se genera un código de acceso (vence en 7 días) para que cree su contraseña.',
      '«Editar» cambia rol, datos y permisos. Rige al instante.',
      'Roles: «Editar rol» para tildar o destildar permisos y fijar los descuentos máximos .',
      'Permisos de una persona: al editarla, abrí «Permisos de esta persona» y tildá o destildá. Lo que difiere del rol queda marcado (agregado) o (quitado).',
      'Descuento propio: dejalo vacío para usar el del rol, o poné uno distinto para esa persona.',
      'Dar de baja: al editarla, destildá «Puede entrar al sistema». Ya no entra, pero su historial queda.',
      'Si alguien olvidó la contraseña, generale un código de acceso nuevo.',
    ],
    consejos: [
      'Los permisos marcados «todas las sucursales» (reportes, compras, configuración) solo se pueden dar a roles que trabajan en todas las sucursales.',
    ],
  },
  {
    id: 'sucursales',
    grupo: 'Configuración',
    titulo: 'Local y depósitos',
    rutas: ['/sucursales'],
    acceso: ['configuracion'],
    quien: 'Administración.',
    resumen: 'Los datos del local y sus depósitos. Las ventas descuentan del depósito principal. Si algún día abren otro local, se suma acá.',
    pasos: ['Revisá nombre y dirección del local.', 'Sumá depósitos si hace falta (por ejemplo, la trastienda) y elegí cuál es el principal.'],
  },
  {
    id: 'importar-web',
    grupo: 'Configuración',
    titulo: 'Traer productos de la web',
    rutas: ['/importar/web'],
    acceso: ['configuracion'],
    quien: 'Administración.',
    resumen:
      'Pasa a la caja los productos de la planilla de la tienda online. Cada talle y color queda como variante con su propio código de barras. Si un producto ya estaba, se actualizan nombre, categoría y precio; no se duplica y el stock de la caja no se toca.',
    pasos: [
      'Tocá «Leer la planilla de la web» (o subí la planilla descargada como Excel).',
      'Mirá la vista previa: productos, códigos que se van a crear y avisos (filas sin ID o con talles raros).',
      'Tocá «Traer a la caja».',
      'Imprimí las etiquetas y pegalas en cada prenda.',
    ],
    consejos: [
      'Cada producto de la web tiene que tener su ID en la columna A: es lo que une la web con la caja.',
      'Los productos con varios talles o colores quedan en 0: contalos con el lector en Ajustes de stock.',
      'Cuando cambien precios o sumen productos en la web, volvé a traerla: se actualiza sin duplicar.',
    ],
  },
  {
    id: 'importar',
    grupo: 'Configuración',
    titulo: 'Importar planilla de Excel',
    rutas: ['/importar'],
    acceso: ['configuracion'],
    quien: 'Administración.',
    resumen: 'Subir una lista de precios de un proveedor o cualquier planilla con código y nombre. Primero ves una vista previa; nada se guarda hasta que confirmás.',
    pasos: [
      'Subí el archivo (.xlsx, .xls o .csv).',
      'Revisá qué columna corresponde a cada dato.',
      'Mirá la vista previa y las filas que no se van a importar.',
      'Confirmá.',
    ],
    consejos: ['Ojo: importar stock reemplaza el stock actual de ese depósito por el de la planilla.'],
  },
  {
    id: 'ajustes',
    grupo: 'Configuración',
    titulo: 'Ajustes del negocio',
    rutas: ['/ajustes'],
    acceso: ['configuracion'],
    quien: 'Administración.',
    resumen: 'Nombre, logo y color; dirección, WhatsApp y redes (salen en tickets y presupuestos); ticket (ancho y texto al pie); validez y pie de los presupuestos; porcentajes de transferencia y efectivo; categorías de gastos.',
  },
  {
    id: 'facturacion',
    grupo: 'Configuración',
    titulo: 'Facturación ARCA',
    rutas: ['/facturacion'],
    acceso: ['facturacion'],
    quien: 'Administración.',
    resumen: 'Datos fiscales, certificado y puntos de venta para emitir facturas y notas de crédito electrónicas.',
    pasos: [
      'Datos del negocio como figuran en ARCA.',
      'Certificado y punto de venta del local (se crea en ARCA del tipo «Factura electrónica – Web Services»).',
      'Modo: desactivada, simulación (para practicar), homologación (pruebas con ARCA) o producción; y si se factura automáticamente a consumidor final.',
    ],
    consejos: ['Vito Store no factura por ahora: está desactivada y fuera del menú. Si algún día hace falta, se activa desde /facturacion.'],
  },
]

export type CasoDeUso = { id: string; titulo: string; situacion: string; pasos: string[]; acceso?: Acceso }

export const CASOS: CasoDeUso[] = [
  {
    id: 'dia-local',
    titulo: 'Un día en el local, de punta a punta',
    situacion: 'Abrís Vito Store a la mañana y lo cerrás a la noche.',
    acceso: ['vender'],
    pasos: [
      'Abrí el sistema (la app instalada en la PC de la caja) y mirá Inicio.',
      'Vender → abrí la caja con el efectivo del cambio.',
      'Vendé durante el día con el lector (F2 para cobrar). Cargá los gastos pagados con la caja en Gastos.',
      'Caja → contá los billetes y cerrá.',
    ],
  },
  {
    id: 'sin-internet',
    titulo: 'Se cortó internet en plena venta',
    situacion: 'Hay cola en la caja y se cae el wifi.',
    acceso: ['vender'],
    pasos: [
      'No cierres nada: arriba aparece «Sin internet» y la caja sigue buscando en el catálogo guardado.',
      'Escaneá, cobrá (F2) y tocá «Imprimir ticket». La venta queda guardada en la computadora.',
      'Cuando vuelve internet, las ventas se suben solas. Si querés, tocá «Subir ahora».',
    ],
  },
  {
    id: 'cambio-talle',
    titulo: 'Una clienta quiere cambiar el talle',
    situacion: 'Compró un conjunto talle M y necesita el L.',
    acceso: ['vender'],
    pasos: [
      'Buscá la venta en Ventas (o escaneá el ticket).',
      'Registrá la devolución del talle M: vuelve al stock.',
      'En Vender, escaneá la etiqueta del talle L y cobrá la diferencia si la hay.',
    ],
  },
  {
    id: 'venta-mixta',
    titulo: 'Paga una parte en efectivo y otra con tarjeta',
    situacion: 'Un conjunto de $30.000; paga $10.000 en efectivo y el resto con débito.',
    acceso: ['vender'],
    pasos: [
      'Dejá el precio en «Lista» (al mezclar con tarjeta no corresponde el de efectivo).',
      'Cobrar (F2) → Efectivo, poné 10.000.',
      '«+ Pagar con dos medios» → Débito; el sistema completa lo que falta.',
      'Confirmá.',
    ],
  },
  {
    id: 'sena',
    titulo: 'Deja una seña y retira después',
    situacion: 'Encarga un conjunto, deja $5.000 y paga el resto cuando la busca.',
    acceso: ['vender'],
    pasos: [
      'Elegí el cliente (o crealo con el nombre).',
      'Agregá el producto y tocá Cobrar.',
      'Marcá «Apartar: la retira después».',
      'Efectivo 5.000 y el resto «A cuenta». Confirmá.',
      'Cuando viene: en Clientes cobrá la deuda; en la venta, «Marcar como retirada».',
    ],
  },
  {
    id: 'cambio',
    titulo: 'Cambio por otro producto',
    situacion: 'Compró una carpeta Nº 3 y necesitaba una Nº 5.',
    acceso: ['vender'],
    pasos: [
      'Vender → «Cambio de producto» → escaneá el ticket o escribí el número de venta.',
      'Marcá la carpeta Nº 3 y «Usar en el cambio».',
      'Escaneá la Nº 5. Si cuesta lo mismo, confirmá sin cobrar; si no, cobrá o devolvé la diferencia.',
    ],
  },
  {
    id: 'llego-mercaderia',
    titulo: 'Llegó mercadería del proveedor',
    situacion: 'Llegó el pedido del proveedor con conjuntos y medias.',
    acceso: ['ingreso'],
    pasos: [
      'Ingreso de mercadería → escaneá cada producto (cada lectura suma uno).',
      'Si algo no existe, se da de alta ahí mismo; si no trae código, «Generar».',
      'Confirmá e imprimí las etiquetas de lo que entró.',
    ],
  },
  {
    id: 'aumento',
    titulo: 'Aumento de precios del 8 %',
    situacion: 'El proveedor aumentó y querés subir la categoría «Escritura».',
    acceso: ['productos'],
    pasos: [
      'Actualizar precios → categoría Escritura → 8 % → redondeo $100.',
      'Revisá la vista previa y aplicá.',
      'Etiquetas → agregá los productos → imprimí para el exhibidor.',
    ],
  },
  {
    id: 'persona-nueva',
    titulo: 'Entra alguien nuevo a atender',
    situacion: 'Empieza a trabajar en la caja.',
    acceso: ['personal'],
    pasos: [
      'Personal y permisos → «Sumar a alguien»: nombre, usuario y rol Vendedor/a.',
      'Pasale el usuario y el código de acceso que aparece.',
      'Entra con «Entrá con tu código de acceso» y crea su contraseña.',
      'Si necesita algo más (por ejemplo, clientes), tildalo en «Permisos de esta persona».',
    ],
  },
]

export const PREGUNTAS: { p: string; r: string; acceso?: Acceso }[] = [
  { p: '¿Por qué no veo una opción que ve mi compañera?', r: 'Cada persona ve lo que su rol y sus permisos le dan. Pedile a Administración el permiso que te falta.' },
  { p: '¿Qué pasa si se corta internet?', r: 'La caja sigue funcionando: busca en el catálogo guardado en la computadora, cobra e imprime el ticket. Las ventas se suben solas cuando vuelve la conexión. El resto de las pantallas necesita internet.', acceso: ['vender'] },
  { p: '¿Cómo instalo el sistema en la PC de la caja?', r: 'Abrilo en Chrome o Edge y tocá «Instalar» (ícono en la barra de direcciones, o menú ⋮ → «Instalar Vito Store»). Queda un ícono en el escritorio y abre directo en Vender.', acceso: ['vender'] },
  { p: '¿Qué precio cobro: lista, transferencia o efectivo?', r: 'Lista para tarjeta. Transferencia si paga todo con transferencia o efectivo. Efectivo si paga todo en efectivo. Si mezcla con tarjeta, va a lista. (Si en Ajustes los porcentajes están en 0, no aparece la elección.)', acceso: ['vender'] },
  { p: '¿Hasta cuánto descuento puedo hacer?', r: 'Lo fija tu rol. Si necesitás más, pedí autorización.', acceso: ['vender'] },
  { p: '¿Puedo vender si el sistema dice stock 0?', r: 'Sí. El stock queda negativo y conviene avisar para que lo corrijan con un ingreso o un ajuste.', acceso: ['vender'] },
  { p: 'El producto tiene varios códigos de barras, ¿cuál escaneo?', r: 'Cualquiera: el sistema guarda el de fábrica y el de la etiqueta del local.', acceso: ['vender'] },
  { p: 'Me equivoqué en una venta, ¿qué hago?', r: 'Si el cliente sigue ahí, devolvé lo que corresponda desde la venta. Si está toda mal, pedí que la anulen.', acceso: ['vender'] },
  { p: '¿Funciona en el celular?', r: 'Sí. El menú queda abajo. Para vender con lector conviene la PC del local, pero todo lo demás anda igual en el celular.' },
  { p: 'Encontré un error o se me ocurre una mejora', r: 'Cargalo en «Ayuda y solicitudes» contando en qué pantalla y qué pasó. Queda registrado y ves la respuesta ahí.' },
]

export const ATAJOS: [string, string][] = [
  ['F2', 'Cobrar la venta (en Vender).'],
  ['Esc', 'Cerrar la ventana de cobro o las sugerencias de búsqueda.'],
  ['Enter', 'En la búsqueda de Vender, agrega el único resultado; en el importe de VARIOS, vuelve al lector.'],
  ['Lector', 'Cada lectura suma una unidad: en Vender, en presupuestos y en el ingreso de mercadería.'],
  ['Ctrl + P', 'Imprimir la pantalla actual (comprobantes, presupuestos, esta guía).'],
]

export const GLOSARIO: [string, string][] = [
  ['Depósito', 'Lugar donde hay stock. El local tiene su depósito principal, del que salen las ventas.'],
  ['Servicio', 'Algo que se vende pero no lleva stock: arreglos, envoltorio de regalo.'],
  ['Importe en la caja', 'Producto cuyo precio se escribe al venderlo: VARIOS, recargos, envíos.'],
  ['Venta sin conexión', 'Venta hecha sin internet. Queda en la computadora con un número SC y se sube sola.'],
  ['Stock mínimo', 'Cantidad a partir de la cual el producto aparece en Inicio para reponer.'],
  ['Precio de lista', 'El precio base, para pagos con tarjeta.'],
  ['Cuenta corriente', 'Lo que un cliente debe o tiene a favor. También existe para proveedores.'],
  ['Saldo a favor', 'Plata del cliente que quedó en el negocio (seña, devolución, vuelto) y se usa en la próxima compra.'],
  ['Apartada', 'Venta cobrada (o señada) que el cliente retira después.'],
  ['Ajuste de stock', 'Corrección por recuento, rotura o pérdida.'],
  ['Rol', 'Conjunto de permisos y topes de descuento (Vendedor/a, Supervisor, Administración).'],
  ['Variante', 'Cada talle y color de un artículo: tiene su propio código de barras, precio y stock.'],
]

const tramos = (r: string) => r.split('/').filter(Boolean)

function coincide(patron: string, ruta: string[]) {
  const p = tramos(patron)
  return p.length === ruta.length && p.every((t, i) => t === '*' || t === ruta[i])
}

/** La sección de ayuda de una pantalla: primero la ruta exacta, después las de `*`. */
export function seccionDeRuta(pathname: string): SeccionGuia | undefined {
  const ruta = tramos(pathname)
  const exacta = SECCIONES.find((s) => s.rutas.some((r) => !r.includes('*') && coincide(r, ruta)))
  return exacta ?? SECCIONES.find((s) => s.rutas.some((r) => coincide(r, ruta)))
}

/** ¿Esta persona usa esto? Sin acceso definido, sí. */
export const puedeVerGuia = (acceso: Acceso | undefined, permisos: readonly string[]) => !acceso || acceso.some((p) => permisos.includes(p))
