import { AppDataSource } from './data-source';
import { createApp } from './app';

const PORT = Number(process.env.PORT) || 8080;
const HOST = process.env.HOST || '0.0.0.0';

AppDataSource.initialize()
  .then(() => {
    createApp(AppDataSource).listen(PORT, HOST, () => console.log(`Mesavia listo en el puerto ${PORT}`));
  })
  .catch((err) => {
    // Sin base de datos no se guarda nada: es mejor no arrancar que aparentar que funciona.
    console.error('No se pudo conectar a la base de datos:', err.message);
    process.exit(1);
  });
