// Configuración Centralizada del Portfolio y Firebase

window.PORTFOLIO_CONFIG = {
  practicePagesEnabled: true,
  // Perfil de Alejandro Caballero
  profile: {
    name: "Alejandro Caballero",
    title: "1º ASIR · Administración de Sistemas Informáticos en Red",
    subtitle: "Linux · Redes · Servidores · Scripting",
    location: "Sevilla, España",
    bio: "Estudiante de 1º de ASIR apasionado por el cacharreo real con servidores, despliegue de servicios en Linux, configuración de redes y automatización.",
    links: {
      github: "https://github.com/",
      linkedin: "https://linkedin.com/",
      email: "alejandrocaballero@example.com"
    }
  },

  // Categorías de Laboratorio y Asignaturas de 1º ASIR
  tags: [
    { id: "all", label: "Todos" },
    { id: "ISO", label: "ISO (Linux/Sistemas)" },
    { id: "PAR", label: "PAR (Redes)" },
    { id: "GBD", label: "GBD (Bases de Datos)" },
    { id: "FH", label: "FH (Hardware)" },
    { id: "Scripts", label: "Scripts (Bash/PowerShell)" }
  ],

  // Credenciales reales de Firebase Firestore
  firebase: {
    apiKey: "AIzaSyBB-x-FW0Iisae7-7OsGAlnoNBgdi5GzOU",
    authDomain: "alejandro-portafolio.firebaseapp.com",
    projectId: "alejandro-portafolio",
    storageBucket: "alejandro-portafolio.firebasestorage.app",
    messagingSenderId: "198769635695",
    appId: "1:198769635695:web:91269eaf106cdb938d389a",
    measurementId: "G-5JEKSLWD3G"
  },

  // Cuenta administradora (Firebase Auth email/password)
  adminEmail: "alejandrocaballeromoreno123@gmail.com"
};
