# Mesavia

Punto de venta para restaurantes con una o varias sucursales: mesas, domicilios, cobros, recibos de 80 mm y cierre de caja. Funciona en computador, tableta y celular, y sigue cobrando si se cae el internet.

*Point of sale for restaurants with one or more branches. React 18, TypeScript, Express, PostgreSQL, Docker. The interface is in Spanish.*

## Qué hace

- **Varias sucursales:** cada una con sus mesas, ventas, gastos y cierre. El dueño ve un informe de todas.
- **Mesas a la medida:** el dueño las agrega, quita, mueve, les cambia el nombre y las separa por zonas (salón, terraza) con el botón "Organizar mesas". Hasta 100 por sucursal.
- **Todos los equipos ven lo mismo:** una mesa abierta en un celular aparece en los demás en unos 3 segundos. Si dos personas agregan a la misma mesa, se suman los dos pedidos.
- **Sin internet:** la caja sigue vendiendo y envía todo cuando vuelve la conexión. Las devoluciones, el cierre y la administración sí necesitan internet.
- **Roles:** dueño, administrador de sucursal y mesero.
- **Colores de día y de noche:** cada persona elige el suyo desde su nombre, arriba a la derecha.
- **Actividad:** quedan registrados descuentos, anulaciones, devoluciones, cambios de precio y ventas a un precio distinto al del menú.
- **Monedas:** pesos colombianos, libras y euros. El impuesto se muestra incluido en el precio, con un solo porcentaje por negocio.
- **Varios clientes en una instalación:** cada negocio solo ve sus datos.

## Qué no hace todavía

| Tema | Estado |
|---|---|
| Factura electrónica (DIAN u otra) | No incluida. El recibo no es una factura electrónica. En Colombia hay que conectarla con un proveedor autorizado antes de venderlo a quien esté obligado |
| España, Francia, Alemania, Italia | No ofrecerlo: esos países piden sistemas de caja certificados o adaptados |
| Cobro con tarjeta | Se registra el medio de pago; el cobro se hace en el datáfono |
| Pantalla de cocina, inventario | No incluidos |
| Varias tarifas de impuesto | Un solo porcentaje por negocio |
| Menú o precios distintos por sucursal | El menú es el mismo en todas |
| Recuperar contraseña por correo | La restablece un administrador. Si el dueño pierde la suya, hay que hacerlo desde el servidor |

## Instalarlo

Necesita Docker.

```bash
cp .env.example .env     # escribe POSTGRES_PASSWORD y SETUP_CODE
docker compose up -d --build
```

Abre http://localhost:8080 y crea el negocio con el `SETUP_CODE`.

**Antes de usarlo con clientes reales:**

1. Ponlo detrás de HTTPS (Caddy, Cloudflare o Render) y escribe `TRUST_PROXY=1`. Sin HTTPS, las contraseñas viajan sin protección.
2. Copia la carpeta `copias/` a otro lugar. Se crea una copia cada noche, pero queda en el mismo equipo.
3. Prueba restaurar una copia en otra base: `pg_restore -d OTRA_BASE copias/ARCHIVO.dump`.

Para registrar otro cliente en la misma instalación:

```bash
docker compose exec app node dist/crear-negocio.js "Negocio" "Sucursal" CO "Nombre del dueño" usuario
```

Los países son `CO`, `GB`, `IE` y `NL`. Muestra una contraseña temporal que la persona cambia al entrar.

## Seguridad

- Contraseñas con scrypt y mínimo 10 caracteres. Las temporales se cambian al primer ingreso.
- La sesión es una cookie que la página no puede leer. En la base solo se guarda su huella, y termina a las 16 horas.
- Tras 8 intentos fallidos la cuenta se bloquea 15 minutos. También hay un límite por dirección.
- Cada solicitud comprueba en el servidor el usuario, su rol, su negocio y su sucursal.
- El servidor vuelve a hacer las cuentas de cada venta y suma el cierre con lo que tiene guardado.
- Al salir se borran del equipo las ventas y los clientes, salvo que falte algo por enviar.

No ha pasado por una auditoría externa.

## Desarrollo

```bash
cd pos-system/backend && npm install && DATABASE_URL=postgresql://... npm run dev
cd pos-system/frontend && npm install && npm run dev
```

Pruebas (la base del servidor debe llevar `test` en el nombre, porque se vacía):

```bash
cd pos-system/frontend && npm test
cd pos-system/backend && DATABASE_URL=postgresql://.../mesavia_test npm test
```

```
pos-system/
├── backend/src/      # auth (acceso), admin (menú, usuarios, informes), branch (mesas, ventas, caja)
└── frontend/src/
    ├── estilo.css    # colores y letras: se cambian aquí
    ├── components/   # pantallas (ui.tsx tiene las piezas comunes)
    └── data/         # reglas (store.ts), datos compartidos entre equipos (sync.ts) y sesión
```

## Autor

Jhon Alejandro Beleño Garzón · [github.com/JaponPLX](https://github.com/JaponPLX)
