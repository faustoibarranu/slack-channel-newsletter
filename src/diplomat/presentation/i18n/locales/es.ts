const es = {
  layout: {
    title: 'TuringLab App',
  },

  welcome: {
    heroTitle: 'TuringLab Webapp Template',
    heroDescription:
      'Crea tu propia aplicación web en TuringHosting — sin necesidad de experiencia en programación. Solo abre este proyecto en tu agente de IA y empieza a describir lo que quieres.',
    whatsIncluded: 'Qué incluye',
    gettingStarted: 'Primeros Pasos',

    features: {
      react: {
        title: 'React 18',
        description:
          'Crea interfaces ricas e interactivas con componentes, hooks y la API moderna de React.',
      },
      typescript: {
        title: 'TypeScript',
        description:
          'Tipado de extremo a extremo entre el código del cliente y del servidor, con definiciones de tipo compartidas.',
      },
      antDesign: {
        title: 'Ant Design',
        description:
          'Componentes de UI de nivel empresarial — tablas, formularios, modales y más — listos para usar.',
      },
      expressApi: {
        title: 'Express API',
        description:
          'Backend Node.js con Express, sirviendo tu API y archivos estáticos bajo BASE_PATH.',
      },
      dynamodb: {
        title: 'DynamoDB',
        description:
          'Base de datos NoSQL gestionada con diseño de tabla única, AWS SDK v3 y soporte de desarrollo local.',
      },
      docker: {
        title: 'Docker + Deploy',
        description:
          'Dockerfile multi-stage listo para TuringHosting. Despliega con un solo comando.',
      },
    },

    steps: {
      openProject: {
        title: 'Abre este proyecto en tu agente de IA',
        description:
          'Abre esta carpeta en <b>Cursor</b> o en <b>Claude Code</b>. El proyecto ya está configurado y listo para usar — no se necesita configuración adicional.',
      },
      describe: {
        title: 'Describe lo que quieres construir',
        description:
          'Dile al agente lo que necesitas: <i>"Crea una página que liste ítems de la base de datos"</i>, <i>"Crea un formulario que guarde datos"</i>, o cualquier otra idea. Sé tan específico o vago como quieras.',
      },
      preview: {
        title: 'Previsualiza tu aplicación localmente',
        description:
          'Pide al agente: <i>"Ejecuta la aplicación para que pueda verla"</i>. Iniciará un servidor local con DynamoDB Local y podrás ver tu aplicación en el navegador, actualizándose en tiempo real.',
      },
      iterate: {
        title: 'Itera — sigue conversando',
        description:
          '¿No te gusta algo? ¿Quieres una nueva funcionalidad? Solo dile al agente: <i>"Cambia los colores"</i>, <i>"Agrega un gráfico"</i>, <i>"Agrega un botón de eliminar"</i>. Sigue hasta que estés satisfecho.',
      },
      deploy: {
        title: 'Despliega en TuringHosting',
        description:
          'Cuando estés satisfecho con el resultado, dile al agente: <i>"Despliega mi aplicación"</i>. Compilará la imagen Docker y la desplegará en TuringHosting para que tu equipo pueda usarla.',
      },
    },
  },

  error: {
    title: 'Algo salió mal',
    defaultMessage: 'Ocurrió un error inesperado.',
    tryAgain: 'Intentar de nuevo',
  },
};

export default es;
