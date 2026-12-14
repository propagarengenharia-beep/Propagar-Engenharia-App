// Etapas padrão dos orçamentos da Propagar, com o peso médio de cada uma no contrato
// e as atividades mais comuns (o diretor ajusta na hora de cadastrar).
export const ETAPAS_PADRAO: { desc: string; peso: number; ativs: string[] }[] = [
  { desc: "Serviços técnicos", peso: 9.3, ativs: ["ART de execução", "Laudo de reforma e aprovação no condomínio", "Placa de obra", "Impressão de projetos", "Acompanhamento técnico"] },
  { desc: "Proteção, mobilização e limpeza", peso: 5.5, ativs: ["Isolamento e proteção", "Mobilização de ferramentas e EPIs", "Limpeza e conservação durante a obra"] },
  { desc: "Demolições", peso: 8.8, ativs: ["Demolição: banheiros", "Demolição: cozinha e serviço", "Demolição: demais ambientes", "Retirada de entulho e caçambas", "Ajustes e arremates"] },
  { desc: "Construção civil", peso: 24.7, ativs: ["Alvenarias novas e vergas", "Regularização e impermeabilização das áreas molhadas", "Revestimentos: banheiros", "Revestimentos: cozinha e serviço", "Revestimentos: demais ambientes", "Assentamento de bancadas", "Rodapés e soleiras", "Ajustes e arremates"] },
  { desc: "Drywall e gesso", peso: 8.8, ativs: ["Forro de gesso", "Sancas e cortineiros", "Fechamentos após as instalações", "Ajustes e arremates"] },
  { desc: "Elétrica e iluminação", peso: 17.7, ativs: ["Infraestrutura e fiação", "Tomadas e comandos", "Circuitos de ar-condicionado e quadro", "Instalação de luminárias e LED", "Ajustes e arremates"] },
  { desc: "Hidráulica e metais", peso: 5.5, ativs: ["Pontos de água e esgoto", "Esperas de dreno do ar-condicionado", "Instalação de louças e metais", "Ajustes e arremates"] },
  { desc: "Pintura", peso: 15.5, ativs: ["Preparação e massa corrida", "Pintura: 1ª demão", "Pintura: 2ª demão", "Retoques após marcenaria e marmoraria"] },
  { desc: "Serviços finais", peso: 2.8, ativs: ["Rejunte dos pisos e revestimentos", "Limpeza grossa de entrega"] },
  { desc: "Diversos", peso: 1.4, ativs: ["Instalação de acessórios dos banhos"] },
];
