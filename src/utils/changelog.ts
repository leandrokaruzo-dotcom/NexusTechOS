export interface ChangelogEntry {
  version: string;
  date: string;
  title: string;
  type: 'major' | 'minor' | 'patch';
  changes: {
    category: 'add' | 'fix' | 'improvement';
    text: string;
  }[];
}

export const CURRENT_APP_VERSION = '2026.07.17.1';

export const CHANGELOG_ENTRIES: ChangelogEntry[] = [
  {
    version: '2026.07.17.1',
    date: '17/07/2026',
    title: 'Super-Módulo de Clientes & Autocomplete de Endereços',
    type: 'major',
    changes: [
      {
        category: 'add',
        text: 'Refatoração Completa do Fluxo de Clientes: O módulo de Clientes foi totalmente desacoplado em subcomponentes modernos e modulares para maior legibilidade e desempenho.'
      },
      {
        category: 'add',
        text: 'Busca via CEP (ViaCEP): Preenchimento automático do endereço completo de clientes a partir do CEP com padrão brasileiro de formatação para GPS.'
      },
      {
        category: 'add',
        text: 'Importador Avançado de Contatos: Suporte para importação via arquivos .vcf, .csv (Google Contacts) e pela API nativa Contact Picker do celular.'
      },
      {
        category: 'improvement',
        text: 'Busca Rápida de Sugestões: Sincronização inteligente com Google Contacts em nuvem que ativa autocomplete de dados ao digitar nome ou fone.'
      }
    ]
  },
  {
    version: '2026.07.16.4',
    date: '16/07/2026',
    title: 'Análise Forense de Etiquetas & OCR Avançado',
    type: 'major',
    changes: [
      {
        category: 'add',
        text: 'Engenharia Reversa de Etiquetas Nacionais: Nova ferramenta analítica embarcada que extrai strings técnicas, correntes, voltagens e CNPJs de fotos danificadas.'
      },
      {
        category: 'add',
        text: 'Rastreamento de Lote e Planta Industrial: Identificação inteligente de lotes de fábricas brasileiras (ex: Whirlpool em Rio Claro via código vertical "EWH1").'
      },
      {
        category: 'add',
        text: 'Laudo Forense do Engenheiro: Seção explicativa interativa sobre a infraestrutura recomendada do local e correspondência fiscal do CNPJ.'
      }
    ]
  },
  {
    version: '2026.07.16.3',
    date: '16/07/2026',
    title: 'Instalação Fácil via QR Code',
    type: 'major',
    changes: [
      {
        category: 'add',
        text: 'QR Code de Instalação: Novo gerador de QR Code interativo adicionado ao modal de instalação para facilitar o escaneamento direto do monitor com a câmera do celular.'
      },
      {
        category: 'add',
        text: 'Central de Atualizações Visual: Nova aba e modal interativo com histórico de versões e melhorias.'
      },
      {
        category: 'add',
        text: 'Detector de Cache Ativo: Alerta inteligente que avisa quando nova versão do código foi carregada, garantindo que você veja o preview atualizar em tempo real.'
      },
      {
        category: 'add',
        text: 'Botão "Limpar Cache & Recarregar": Permite limpar cache local e forçar a atualização imediata dos arquivos no navegador.'
      }
    ]
  },
  {
    version: '2026.07.16.1',
    date: '16/07/2026',
    title: 'Estabilização de Dados',
    type: 'minor',
    changes: [
      {
        category: 'fix',
        text: 'Diagnóstico de conexões órfãs e validação em tempo real das coleções de Clientes e Recibos.'
      },
      {
        category: 'improvement',
        text: 'Ajuste de escuta nas atualizações de rotas e agendamentos de Visitas Técnicas.'
      }
    ]
  },
  {
    version: '2026.07.13.1',
    date: '13/07/2026',
    title: 'Recursos Avançados e IA',
    type: 'major',
    changes: [
      {
        category: 'add',
        text: 'Especialista Linha Branca IA: Assistente inteligente integrado com Gemini para consulta instantânea de códigos de erro e diagnósticos em campo.'
      },
      {
        category: 'add',
        text: 'Gerador de Etiquetas Térmicas: Nova ferramenta para imprimir etiquetas de aparelhos e ordens de serviço direto do celular ou computador.'
      },
      {
        category: 'add',
        text: 'Fluxo de Caixa Premium: Nova visualização de fluxo de caixa com proteção de senha administrativa e gráficos interativos.'
      },
      {
        category: 'improvement',
        text: 'Melhorias de Design: Interface polida com suporte completo a Modo Escuro de alto contraste e layout bento grid.'
      }
    ]
  }
];
