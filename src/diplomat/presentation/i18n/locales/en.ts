const en = {
  layout: {
    title: 'TuringLab App',
  },

  welcome: {
    heroTitle: 'TuringLab Webapp Template',
    heroDescription:
      'Build your own web app on TuringHosting — no coding experience required. Just open this project in your AI agent and start describing what you want.',
    whatsIncluded: "What's Included",
    gettingStarted: 'Getting Started',

    features: {
      react: {
        title: 'React 18',
        description:
          'Build rich, interactive UIs with components, hooks, and the modern React API.',
      },
      typescript: {
        title: 'TypeScript',
        description:
          'End-to-end type safety across client and server code, with shared type definitions.',
      },
      antDesign: {
        title: 'Ant Design',
        description:
          'Enterprise-grade UI components — tables, forms, modals, and more — ready to use.',
      },
      expressApi: {
        title: 'Express API',
        description:
          'Node.js backend with Express, serving your API and static files behind BASE_PATH.',
      },
      dynamodb: {
        title: 'DynamoDB',
        description:
          'Managed NoSQL database with single-table design, AWS SDK v3, and local dev support.',
      },
      docker: {
        title: 'Docker + Deploy',
        description:
          'Multi-stage Dockerfile ready for TuringHosting. Deploy with a single command.',
      },
    },

    steps: {
      openProject: {
        title: 'Open this project in your AI agent',
        description:
          'Open this folder in <b>Cursor</b> or <b>Claude Code</b>. The project is already set up and ready to go — no configuration needed.',
      },
      describe: {
        title: 'Describe what you want to build',
        description:
          'Tell the AI what you need: <i>"Build me a page that lists items from the database"</i>, <i>"Create a form that saves data"</i>, or whatever your idea is. Be as specific or as vague as you like.',
      },
      preview: {
        title: 'Preview your app locally',
        description:
          'Ask the agent: <i>"Run the app so I can preview it"</i>. It will start a local server with DynamoDB Local and you\'ll see your app in the browser, updating in real time.',
      },
      iterate: {
        title: 'Iterate — keep chatting',
        description:
          'Don\'t like something? Want a new feature? Just tell the agent: <i>"Change the colors"</i>, <i>"Add a chart"</i>, <i>"Add a delete button"</i>. Keep going until you\'re happy.',
      },
      deploy: {
        title: 'Deploy to TuringHosting',
        description:
          'When you\'re happy with the result, tell the agent: <i>"Deploy my app"</i>. It will build the Docker image and deploy to TuringHosting so your team can use it.',
      },
    },
  },

  error: {
    title: 'Something went wrong',
    defaultMessage: 'An unexpected error occurred.',
    tryAgain: 'Try again',
  },
};

export default en;
