import { Redirect } from 'expo-router';

export default function Index() {
  // La app arranca directo en la lista de proyectos.
  // El "primer proyecto" se crea desde el FAB de home (mismo modal que "nuevo proyecto").
  // En v0.2 podemos re-introducir un onboarding con saludo y tutorial si Rubén lo pide.
  return <Redirect href="/(main)/home" />;
}