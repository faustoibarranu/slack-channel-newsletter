const ptBR = {
  layout: {
    title: 'TuringLab App',
  },

  welcome: {
    heroTitle: 'TuringLab Webapp Template',
    heroDescription:
      'Crie sua própria aplicação web no TuringHosting — sem precisar de experiência com código. Basta abrir este projeto no seu agente de IA e começar a descrever o que você quer.',
    whatsIncluded: 'O que está incluso',
    gettingStarted: 'Primeiros Passos',

    features: {
      react: {
        title: 'React 18',
        description:
          'Crie interfaces ricas e interativas com componentes, hooks e a API moderna do React.',
      },
      typescript: {
        title: 'TypeScript',
        description:
          'Tipagem de ponta a ponta entre o código do cliente e do servidor, com definições de tipo compartilhadas.',
      },
      antDesign: {
        title: 'Ant Design',
        description:
          'Componentes de UI de nível empresarial — tabelas, formulários, modais e mais — prontos para uso.',
      },
      expressApi: {
        title: 'Express API',
        description:
          'Backend Node.js com Express, servindo sua API e arquivos estáticos sob BASE_PATH.',
      },
      dynamodb: {
        title: 'DynamoDB',
        description:
          'Banco de dados NoSQL gerenciado com design de tabela única, AWS SDK v3 e suporte para desenvolvimento local.',
      },
      docker: {
        title: 'Docker + Deploy',
        description:
          'Dockerfile multi-stage pronto para TuringHosting. Faça deploy com um único comando.',
      },
    },

    steps: {
      openProject: {
        title: 'Abra este projeto no seu agente de IA',
        description:
          'Abra esta pasta no <b>Cursor</b> ou no <b>Claude Code</b>. O projeto já está configurado e pronto para uso — nenhuma configuração necessária.',
      },
      describe: {
        title: 'Descreva o que você quer construir',
        description:
          'Diga ao agente o que você precisa: <i>"Crie uma página que liste itens do banco de dados"</i>, <i>"Crie um formulário que salve dados"</i>, ou qualquer outra ideia. Seja tão específico ou vago quanto quiser.',
      },
      preview: {
        title: 'Visualize sua aplicação localmente',
        description:
          'Peça ao agente: <i>"Rode a aplicação para eu visualizar"</i>. Ele iniciará um servidor local com DynamoDB Local e você poderá ver sua aplicação no navegador, atualizando em tempo real.',
      },
      iterate: {
        title: 'Itere — continue conversando',
        description:
          'Não gostou de algo? Quer uma nova funcionalidade? Basta dizer ao agente: <i>"Mude as cores"</i>, <i>"Adicione um gráfico"</i>, <i>"Adicione um botão de excluir"</i>. Continue até ficar satisfeito.',
      },
      deploy: {
        title: 'Publique no TuringHosting',
        description:
          'Quando estiver satisfeito com o resultado, diga ao agente: <i>"Publique minha aplicação"</i>. Ele vai compilar a imagem Docker e fazer deploy no TuringHosting para que sua equipe possa usar.',
      },
    },
  },

  error: {
    title: 'Algo deu errado',
    defaultMessage: 'Ocorreu um erro inesperado.',
    tryAgain: 'Tentar novamente',
  },
};

export default ptBR;
