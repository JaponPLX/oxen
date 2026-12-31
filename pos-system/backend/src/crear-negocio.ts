// Registra un cliente nuevo: node dist/crear-negocio.js "Negocio" "Sucursal" CO "Nombre del dueño" usuario
import { createBusiness, parseNewBusiness } from './auth';
import { AppDataSource } from './data-source';
import { temporaryPassword } from './security';

const [businessName, branchName, country, name, username] = process.argv.slice(2);

(async () => {
  const password = temporaryPassword();
  const data = parseNewBusiness({ businessName, branchName, country, name, username, password });
  await AppDataSource.initialize();
  await AppDataSource.transaction((tx) => createBusiness(tx, { ...data, temporary: true }));
  console.log(`Negocio creado. Usuario: ${data.username}  Contraseña temporal: ${password}`);
  await AppDataSource.destroy();
})().catch((e) => {
  console.error(e.message, '\nUso: crear-negocio "Negocio" "Sucursal" CO|GB|IE|NL "Nombre del dueño" usuario');
  process.exit(1);
});
