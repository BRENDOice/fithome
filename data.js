/* ==========================================================================
   FitHome PRO — Base de Dados Estática
   Exercícios, Substituições, Cadências, Alimentos e Presets
   REGRA ESTRITA: Nenhum exercício excluído por desconforto consta aqui.
   ========================================================================== */

const CADENCE_PRESETS = {
    '3-1-1': { label: '3-1-1 (Padrão)', down: 3, pause: 1, up: 1, desc: '3s descida • 1s pausa • 1s subida' },
    '4-1-1': { label: '4-1-1 (Stiff/Zottman)', down: 4, pause: 1, up: 1, desc: '4s descida • 1s pausa • 1s subida' },
    '2-2-1': { label: '2-2-1 (Pausa Longa)', down: 2, pause: 2, up: 1, desc: '2s descida • 2s pausa • 1s subida' }
};

const SUBSTITUTIONS = {
    peito_superior: [
        { name: 'Flexão Declinada com Pausa', equip: 'Pés no sofá', note: '2s de pausa lá embaixo antes de subir' },
        { name: 'Flexão Pike', equip: 'Peso corporal', note: 'Quadril alto, transfere carga para ombro e peitoral superior' }
    ],
    peito_medio: [
        { name: 'Flexão com Pausa', equip: 'Peso corporal', note: '2s parado a 2 cm do chão' },
        { name: 'Flexão com Mãos Abertas', equip: 'Peso corporal', note: 'Foco maior em alongamento do peitoral' },
        { name: 'Crucifixo no Chão', equip: '2x Halteres 5kg', note: 'Deitado, abertura controlada e esmagando no topo' }
    ],
    ombros_dev: [
        { name: 'Arnold Press', equip: '2x Halteres 5kg', note: 'Rotação dos punhos durante a subida' },
        { name: 'Elevação Frontal', equip: '2x Halteres 5kg', note: 'Foco isolado em deltoide anterior' },
        { name: 'Elevação Lateral com Pausa', equip: '2x Halteres 5kg', note: '2s no topo ou drop-set mecânico com parciais no final' }
    ],
    ombros_lat: [
        { name: 'Elevação Lateral com Pausa (2s)', equip: '2x Halteres 5kg', note: 'Ou drop-set mecânico fazendo parciais no final' },
        { name: 'Arnold Press', equip: '2x Halteres 5kg', note: 'Rotação durante a subida para ativação global do ombro' },
        { name: 'Elevação Frontal', equip: '2x Halteres 5kg', note: 'Foco em deltoide anterior' }
    ],
    triceps_geral: [
        { name: 'Tríceps Coice (Kickback)', equip: '2x Halteres 5kg', note: '1s de contração máxima com braço estendido' },
        { name: 'Flexão Fechada com Apoio Elevado', equip: 'Mãos no sofá', note: 'Mais repetições e controle total do tríceps' }
    ],
    triceps_coice: [
        { name: 'Flexão Fechada com Apoio Elevado', equip: 'Mãos no sofá', note: 'Mais repetições e controle sem perder estímulo' },
        { name: 'Tríceps Banco / Dip', equip: 'Sofá / cadeira', note: 'Descida controlada em 3s' }
    ],
    isometria_peito: [
        { name: 'Flexão com Pausa (2s embaixo)', equip: 'Peso corporal', note: 'Sustente 2s a 2 cm do chão a cada repetição' },
        { name: 'Crucifixo no Chão', equip: '2x Halteres 5kg', note: 'Abertura lenta de 3s para finalizar o peito com alongamento' }
    ],
    costas_curvada: [
        { name: 'Remada Curvada Pegada Supinada', equip: '2x Halteres 5kg', note: 'Palmas para frente; ativa mais bíceps e dorsal inferior' },
        { name: 'Remada Unilateral com Pausa', equip: 'Halter 5kg', note: 'Pausa de 2s no topo espremendo escápula' },
        { name: 'Crucifixo Inverso Curvado', equip: '2x Halteres 5kg', note: 'Deltoide posterior e parte alta das costas' }
    ],
    costas_serrote: [
        { name: 'Remada Unilateral com Pausa (2s)', equip: 'Halter 5kg', note: 'Segure 2s no ponto mais alto com cotovelo no quadril' },
        { name: 'Remada Curvada Pegada Supinada', equip: '2x Halteres 5kg', note: 'Palmas pra frente, ativando dorsal inferior' },
        { name: 'Crucifixo Inverso Curvado', equip: '2x Halteres 5kg', note: 'Deltoide posterior e parte alta das costas' }
    ],
    lombar_core: [
        { name: 'Prancha Dinâmica (Tocar Ombro)', equip: 'Peso corporal', note: 'Alternar braços sem girar o quadril' },
        { name: 'Crucifixo Inverso Curvado', equip: '2x Halteres 5kg', note: 'Fortalece postura e parte alta das costas' }
    ],
    biceps_antebraco: [
        { name: 'Rosca Concentrada', equip: 'Halter 5kg', note: 'Sentado com apoio do cotovelo na coxa' },
        { name: 'Rosca Alternada com Supinação Lenta', equip: '2x Halteres 5kg', note: 'Gire o punho devagar durante a subida' },
        { name: 'Rosca Martelo Cruzada', equip: '2x Halteres 5kg', note: 'Puxe em direção ao ombro oposto' },
        { name: 'Flexão e Extensão de Punho', equip: 'Halter 5kg', note: 'Trabalho isolado de antebraço' }
    ],
    pernas_quad: [
        { name: 'Afundo / Passada Estática', equip: '2x Halteres 5kg', note: 'Estabilidade e foco unilateral (+ caneleiras opcional)' },
        { name: 'Agachamento Goblet com Pausa', equip: '2x Halteres 5kg', note: 'Segurando os 2 halteres no peito + pausa de 2s embaixo' }
    ],
    pernas_sumo: [
        { name: 'Agachamento Goblet com Pausa', equip: '2x Halteres 5kg', note: 'Segurando os 2 halteres no peito + pausa de 2s embaixo' },
        { name: 'Afundo / Passada Estática', equip: '2x Halteres 5kg', note: 'Unilateral focado em quadríceps e glúteos' }
    ],
    pernas_post: [
        { name: 'Good Morning (Bom Dia)', equip: '2x Halteres 5kg', note: 'Halteres apoiados no peito/ombros — posterior e lombar' }
    ],
    panturrilha: [
        { name: 'Panturrilha Bilateral com Pausa (3s)', equip: 'Peso corporal / 2x 5kg', note: '3s no topo e descida lenta — menos fadiga de equilíbrio' }
    ],
    core_infra: [
        { name: 'Elevação de Pernas com Caneleiras', equip: 'Caneleiras 4kg ou 5kg', note: 'Progressão direta de carga no abdômen inferior' },
        { name: 'Prancha Dinâmica (Tocar Ombro)', equip: 'Peso corporal', note: 'Tocar ombros alternadamente sem girar o quadril' }
    ],
    core_supra: [
        { name: 'Abdominal Bicicleta', equip: 'Peso corporal', note: 'Foco em oblíquos e abdômen superior' },
        { name: 'Prancha Dinâmica (Tocar Ombro)', equip: 'Peso corporal', note: 'Ativação completa do core sem balançar o quadril' }
    ],
    core_prancha: [
        { name: 'Prancha Dinâmica (Tocar Ombro)', equip: 'Peso corporal', note: 'Sem girar o quadril durante as trocas' },
        { name: 'Abdominal Bicicleta', equip: 'Peso corporal', note: 'Oblíquos e supra em movimento contínuo' },
        { name: 'Elevação de Pernas com Caneleiras', equip: 'Caneleiras 4kg ou 5kg', note: 'Progressão intensa de core inferior' }
    ]
};

const WORKOUT_DATA = {
    single: {
        A: {
            title: 'Treino A — Empurrar (Turno Único)',
            subtitle: 'Peito, ombros e tríceps em uma sessão contínua.',
            groups: [{
                id: 'single-A-all', label: 'Sessão Única • Peito, Ombros & Tríceps', badge: 'Turno Único', accent: 'emerald',
                items: [
                    { id: 'sA1', name: 'Flexão Declinada', sets: '4 x 10 a 12', totalSets: 4, equip: 'Pés no sofá / cadeira', focus: 'Peitoral Superior', cue: 'Cadência lenta (3s descida).', cadence: '3-1-1', subKey: 'peito_superior' },
                    { id: 'sA2', name: 'Flexão Tradicional no Chão', sets: '3 x 10 a 12', totalSets: 3, equip: 'Peso corporal', focus: 'Peitoral Médio', cue: 'Mãos posicionadas a 45°.', cadence: '3-1-1', subKey: 'peito_medio' },
                    { id: 'sA3', name: 'Desenvolvimento com Halteres', sets: '3 x 10 a 12', totalSets: 3, equip: '2x Halteres 5kg', focus: 'Ombros (Anterior)', cue: 'Sem travar cotovelos no topo.', cadence: '3-1-1', subKey: 'ombros_dev' },
                    { id: 'sA4', name: 'Elevação Lateral com Halteres', sets: '4 x 12 a 15', totalSets: 4, equip: '2x Halteres 5kg', focus: 'Ombros (Largura)', cue: 'Pausa de 1s a 2s no ponto alto.', cadence: '2-2-1', subKey: 'ombros_lat' },
                    { id: 'sA5', name: 'Flexão Fechada (Diamond)', sets: '3 x 8 a 12', totalSets: 3, equip: 'Peso corporal', focus: 'Tríceps & Miolo', cue: 'Cotovelos colados no corpo.', cadence: '3-1-1', subKey: 'triceps_geral' },
                    { id: 'sA6', name: 'Tríceps Banco / Dip', sets: '4 x 10 a 12', totalSets: 4, equip: 'Sofá / cadeira (+ caneleira)', focus: 'Tríceps', cue: 'Controle a descida em 3 segundos.', cadence: '3-1-1', subKey: 'triceps_geral' },
                    { id: 'sA7', name: 'Isometria na Flexão (Hold)', sets: '3 x até a falha', totalSets: 3, equip: 'Peso corporal', focus: 'Finalizador de Peito', cue: 'Sustente o corpo a 2 cm do chão.', cadence: 'iso', subKey: 'isometria_peito' }
                ]
            }]
        },
        B: {
            title: 'Treino B — Pernas & Abdômen (Turno Único)',
            subtitle: 'Sessão completa de membros inferiores e core de uma só vez.',
            groups: [{
                id: 'single-B-all', label: 'Sessão Única • Pernas & Core', badge: 'Turno Único', accent: 'emerald',
                items: [
                    { id: 'sB1', name: 'Agachamento Búlgaro', sets: '4 x 10 a 12 / perna', totalSets: 4, equip: 'Pé no sofá + 5kg / caneleiras', focus: 'Quadríceps & Glúteos', cue: 'Descida profunda e controlada.', cadence: '3-1-1', subKey: 'pernas_quad' },
                    { id: 'sB2', name: 'Agachamento Sumô com Pausa', sets: '3 x 12 a 15', totalSets: 3, equip: '1 ou 2 Halteres 5kg', focus: 'Adutores & Glúteos', cue: 'Pausa de 2s lá embaixo.', cadence: '2-2-1', subKey: 'pernas_sumo' },
                    { id: 'sB3', name: 'Stiff com Halteres', sets: '4 x 12 a 15', totalSets: 4, equip: '2x Halteres 5kg', focus: 'Posterior de Coxa', cue: 'Cadência de 4s descendo alongando.', cadence: '4-1-1', subKey: 'pernas_post' },
                    { id: 'sB4', name: 'Elevação de Panturrilha Unilateral', sets: '4 x 12 a 15 / perna', totalSets: 4, equip: 'No degrau + halter 5kg', focus: 'Panturrilhas', cue: 'Pausa de 2s no pico de altura.', cadence: '2-2-1', subKey: 'panturrilha' },
                    { id: 'sB5', name: 'Abdominal Infra (Elevação de Pernas)', sets: '3 x 12 a 15', totalSets: 3, equip: 'Deitado (+ caneleiras 4/5kg)', focus: 'Abdômen Inferior', cue: 'Desça devagar sem tocar o chão.', cadence: '3-1-1', subKey: 'core_infra' },
                    { id: 'sB6', name: 'Abdominal Supra (Curto)', sets: '3 x 15 a 20', totalSets: 3, equip: 'Peso corporal', focus: 'Abdômen Superior', cue: 'Pausa de 1s no topo soltando o ar.', cadence: '2-2-1', subKey: 'core_supra' },
                    { id: 'sB7', name: 'Prancha Abdominal', sets: '3 x 45 a 60 seg', totalSets: 3, equip: 'Peso corporal', focus: 'Core Total', cue: 'Abdômen 100% contraído o tempo todo.', cadence: 'iso', subKey: 'core_prancha' }
                ]
            }]
        },
        C: {
            title: 'Treino C — Puxar & Bíceps (Turno Único)',
            subtitle: 'Costas, lombar, bíceps e antebraço em uma única sessão.',
            groups: [{
                id: 'single-C-all', label: 'Sessão Única • Costas, Bíceps & Antebraço', badge: 'Turno Único', accent: 'emerald',
                items: [
                    { id: 'sC1', name: 'Remada Curvada com Halteres', sets: '4 x 12 a 15', totalSets: 4, equip: '2x Halteres 5kg', focus: 'Dorsal & Miolo', cue: 'Esprema as escápulas 1s no topo.', cadence: '3-1-1', subKey: 'costas_curvada' },
                    { id: 'sC2', name: 'Remada Unilateral / Serrote', sets: '4 x 12 a 15 / lado', totalSets: 4, equip: 'Halter 5kg (apoio no sofá)', focus: 'Latíssimo', cue: 'Puxe o cotovelo rumo ao quadril.', cadence: '3-1-1', subKey: 'costas_serrote' },
                    { id: 'sC3', name: 'Perdigueiro (Bird-Dog)', sets: '3 x 10 a 12 / lado', totalSets: 3, equip: 'Peso corporal / caneleira leve', focus: 'Lombar & Core', cue: 'Estabilidade total de tronco.', cadence: '2-2-1', subKey: 'lombar_core' },
                    { id: 'sC4', name: 'Rosca Zottman', sets: '4 x 10 a 12', totalSets: 4, equip: '2x Halteres 5kg', focus: 'Bíceps & Antebraço', cue: 'Subida firme, descida inversa em 4s.', cadence: '4-1-1', subKey: 'biceps_antebraco' },
                    { id: 'sC5', name: 'Rosca Africana / Spider', sets: '4 x 10 a 12', totalSets: 4, equip: '2x Halteres 5kg (cadeira)', focus: 'Pico de Bíceps', cue: 'Tensão contínua sem roubo.', cadence: '3-1-1', subKey: 'biceps_antebraco' },
                    { id: 'sC6', name: 'Rosca Martelo', sets: '4 x 10 a 12', totalSets: 4, equip: '2x Halteres 5kg', focus: 'Braquial', cue: 'Volume lateral para engrossar o braço.', cadence: '3-1-1', subKey: 'biceps_antebraco' },
                    { id: 'sC7', name: 'Rosca Inversa', sets: '3 x 12 a 15', totalSets: 3, equip: '2x Halteres 5kg', focus: 'Antebraço & Pegada', cue: 'Palmas viradas para baixo.', cadence: '3-1-1', subKey: 'biceps_antebraco' }
                ]
            }]
        }
    },

    split: {
        A: {
            title: 'Treino A — Empurrar (2 Turnos)',
            subtitle: 'Dividido entre Manhã (Peito e Ombro) e Tarde/Noite (Tríceps e Finalização).',
            groups: [
                {
                    id: 'split-A-1', label: 'Parte 1 — Manhã • Peito e Ombro', badge: 'Turno 1 • Manhã', accent: 'amber',
                    items: [
                        { id: 'pA1', name: 'Flexão Declinada', sets: '4 x 10 a 12', totalSets: 4, equip: 'Pés no sofá', focus: 'Peitoral Superior', cue: 'Cadência lenta (3s descida).', cadence: '3-1-1', subKey: 'peito_superior' },
                        { id: 'pA2', name: 'Flexão Tradicional no Chão', sets: '3 x 10 a 12', totalSets: 3, equip: 'Peso corporal', focus: 'Peitoral Médio', cue: 'Mãos posicionadas a 45°.', cadence: '3-1-1', subKey: 'peito_medio' },
                        { id: 'pA3', name: 'Desenvolvimento com Halteres', sets: '3 x 10 a 12', totalSets: 3, equip: '2x Halteres 5kg', focus: 'Ombros (Anterior)', cue: 'Sem travar cotovelos no topo.', cadence: '3-1-1', subKey: 'ombros_dev' },
                        { id: 'pA4', name: 'Elevação Lateral com Halteres', sets: '4 x 12 a 15', totalSets: 4, equip: '2x Halteres 5kg', focus: 'Ombros (Largura)', cue: 'Pausa de 1s a 2s no topo.', cadence: '2-2-1', subKey: 'ombros_lat' }
                    ]
                },
                {
                    id: 'split-A-2', label: 'Parte 2 — Tarde/Noite • Tríceps e Finalização', badge: 'Turno 2 • Tarde/Noite', accent: 'purple',
                    items: [
                        { id: 'pA5', name: 'Flexão Fechada / Diamond', sets: '3 x 8 a 12', totalSets: 3, equip: 'Peso corporal', focus: 'Tríceps & Miolo', cue: 'Cotovelos rente ao corpo.', cadence: '3-1-1', subKey: 'triceps_geral' },
                        { id: 'pA6', name: 'Tríceps Banco / Dip', sets: '4 x 10 a 12', totalSets: 4, equip: 'Sofá / cadeira', focus: 'Tríceps', cue: 'Descida controlada em 3s.', cadence: '3-1-1', subKey: 'triceps_geral' },
                        { id: 'pA7', name: 'Tríceps Coice (Kickback) com Halteres', sets: '3 x 12 a 15', totalSets: 3, equip: '2x Halteres 5kg', focus: 'Tríceps (Isolado)', cue: 'Contração máxima de 1s no topo.', cadence: '2-2-1', subKey: 'triceps_coice' },
                        { id: 'pA8', name: 'Isometria na Flexão', sets: '3 x até a falha', totalSets: 3, equip: 'Peso corporal', focus: 'Finalizador de Peito', cue: 'Sustentar a 2 cm do chão.', cadence: 'iso', subKey: 'isometria_peito' }
                    ]
                }
            ]
        },
        B: {
            title: 'Treino B — Pernas & Abdômen (2 Turnos)',
            subtitle: 'Manhã dedicada a pernas completas e Tarde/Noite focada em core.',
            groups: [
                {
                    id: 'split-B-1', label: 'Parte 1 — Manhã • Pernas', badge: 'Turno 1 • Manhã', accent: 'amber',
                    items: [
                        { id: 'pB1', name: 'Agachamento Búlgaro', sets: '4 x 10 a 12 / perna', totalSets: 4, equip: 'Pé no sofá + halteres/caneleiras', focus: 'Quadríceps & Glúteos', cue: 'Amplitude máxima e controle.', cadence: '3-1-1', subKey: 'pernas_quad' },
                        { id: 'pB2', name: 'Agachamento Sumô com Pausa', sets: '3 x 12 a 15', totalSets: 3, equip: '1 ou 2 Halteres 5kg', focus: 'Adutores & Glúteos', cue: 'Pausa de 2s lá embaixo.', cadence: '2-2-1', subKey: 'pernas_sumo' },
                        { id: 'pB3', name: 'Stiff com Halteres', sets: '4 x 12 a 15', totalSets: 4, equip: '2x Halteres 5kg', focus: 'Posterior de Coxa', cue: 'Descida lenta de 4s alongando.', cadence: '4-1-1', subKey: 'pernas_post' },
                        { id: 'pB4', name: 'Elevação de Panturrilha Unilateral no Degrau', sets: '4 x 12 a 15 / perna', totalSets: 4, equip: 'Degrau + halter 5kg', focus: 'Panturrilhas', cue: 'Pausa de 2s no topo.', cadence: '2-2-1', subKey: 'panturrilha' }
                    ]
                },
                {
                    id: 'split-B-2', label: 'Parte 2 — Tarde/Noite • Abdômen / Core', badge: 'Turno 2 • Tarde/Noite', accent: 'purple',
                    items: [
                        { id: 'pB5', name: 'Abdominal Infra (Elevação de Pernas)', sets: '3 x 12 a 15', totalSets: 3, equip: 'Peso corporal (+ caneleira)', focus: 'Abdômen Inferior', cue: 'Controle a descida sem encostar no chão.', cadence: '3-1-1', subKey: 'core_infra' },
                        { id: 'pB6', name: 'Abdominal Supra (Curto)', sets: '3 x 15 a 20', totalSets: 3, equip: 'Peso corporal', focus: 'Abdômen Superior', cue: '1s de pausa no topo espremendo.', cadence: '2-2-1', subKey: 'core_supra' },
                        { id: 'pB7', name: 'Prancha Abdominal', sets: '3 x 45 a 60 seg', totalSets: 3, equip: 'Peso corporal', focus: 'Core Total', cue: 'Abdômen e glúteos travados.', cadence: 'iso', subKey: 'core_prancha' }
                    ]
                }
            ]
        },
        C: {
            title: 'Treino C — Puxar (2 Turnos)',
            subtitle: 'Costas e lombar pela manhã; bíceps e antebraço à tarde ou noite.',
            groups: [
                {
                    id: 'split-C-1', label: 'Parte 1 — Manhã • Costas e Lombar', badge: 'Turno 1 • Manhã', accent: 'amber',
                    items: [
                        { id: 'pC1', name: 'Remada Curvada com Halteres', sets: '4 x 12 a 15', totalSets: 4, equip: '2x Halteres 5kg', focus: 'Dorsal & Miolo', cue: 'Esprema as escápulas no topo.', cadence: '3-1-1', subKey: 'costas_curvada' },
                        { id: 'pC2', name: 'Remada Unilateral / Serrote', sets: '4 x 12 a 15 / lado', totalSets: 4, equip: 'Halter 5kg', focus: 'Latíssimo', cue: 'Puxe o cotovelo rumo ao quadril.', cadence: '3-1-1', subKey: 'costas_serrote' },
                        { id: 'pC3', name: 'Perdigueiro (Bird-Dog)', sets: '3 x 10 a 12 / lado', totalSets: 3, equip: 'Peso corporal / caneleira leve', focus: 'Lombar & Core', cue: 'Estabilidade total do tronco.', cadence: '2-2-1', subKey: 'lombar_core' }
                    ]
                },
                {
                    id: 'split-C-2', label: 'Parte 2 — Tarde/Noite • Bíceps e Antebraço', badge: 'Turno 2 • Tarde/Noite', accent: 'purple',
                    items: [
                        { id: 'pC4', name: 'Rosca Zottman', sets: '4 x 10 a 12', totalSets: 4, equip: '2x Halteres 5kg', focus: 'Bíceps & Antebraço', cue: 'Descida inversa em 4s.', cadence: '4-1-1', subKey: 'biceps_antebraco' },
                        { id: 'pC5', name: 'Rosca Africana / Spider', sets: '4 x 10 a 12', totalSets: 4, equip: '2x Halteres 5kg (cadeira)', focus: 'Pico de Bíceps', cue: 'Apoiado na cadeira, sem balanço.', cadence: '3-1-1', subKey: 'biceps_antebraco' },
                        { id: 'pC6', name: 'Rosca Martelo', sets: '4 x 10 a 12', totalSets: 4, equip: '2x Halteres 5kg', focus: 'Braquial', cue: 'Densidade e volume lateral.', cadence: '3-1-1', subKey: 'biceps_antebraco' },
                        { id: 'pC7', name: 'Rosca Inversa', sets: '3 x 12 a 15', totalSets: 3, equip: '2x Halteres 5kg', focus: 'Antebraço & Pegada', cue: 'Palmas para baixo com controle.', cadence: '3-1-1', subKey: 'biceps_antebraco' }
                    ]
                }
            ]
        }
    },

    fullbody: {
        FB: {
            title: 'Treino Full Body — Corpo Todo em 1 Sessão',
            subtitle: 'Para dias corridos ou juntar treinos atrasados (ex.: sexta + segunda).',
            groups: [{
                id: 'fullbody-all', label: 'Sessão Completa • Corpo Inteiro', badge: 'Full Body', accent: 'sky',
                items: [
                    { id: 'fb1', name: 'Flexão Declinada (ou pausa 2s embaixo)', sets: '3 x 10 a 12', totalSets: 3, equip: 'Pés no sofá', focus: 'Peito / Ombro', cue: 'Cadência controlada 3s na descida.', cadence: '3-1-1', subKey: 'peito_superior' },
                    { id: 'fb2', name: 'Agachamento Búlgaro (ou Sumô com pausa)', sets: '3 x 10 a 12', totalSets: 3, equip: 'Halteres 5kg / caneleiras', focus: 'Pernas / Glúteos', cue: 'Amplitude máxima e controle.', cadence: '3-1-1', subKey: 'pernas_quad' },
                    { id: 'fb3', name: 'Remada Curvada com Halteres', sets: '3 x 12 a 15', totalSets: 3, equip: '2x Halteres 5kg', focus: 'Costas', cue: 'Esprema as escápulas 1s no topo.', cadence: '3-1-1', subKey: 'costas_curvada' },
                    { id: 'fb4', name: 'Stiff com Halteres', sets: '3 x 12 a 15', totalSets: 3, equip: '2x Halteres 5kg', focus: 'Posterior / Glúteos', cue: 'Descida lenta 4s alongando posterior.', cadence: '4-1-1', subKey: 'pernas_post' },
                    { id: 'fb5', name: 'Desenvolvimento ou Elevação Lateral', sets: '3 x 12 a 15', totalSets: 3, equip: '2x Halteres 5kg', focus: 'Ombros', cue: 'Controle total sem balançar o corpo.', cadence: '2-2-1', subKey: 'ombros_dev' },
                    { id: 'fb6', name: 'Bi-set Braços: Rosca Zottman + Tríceps Banco/Coice', sets: '3 x 10 a 12 cada', totalSets: 3, equip: '2x Halteres 5kg / sofá', focus: 'Bíceps + Tríceps', cue: 'Faça um seguido do outro sem pausa.', cadence: '4-1-1', subKey: 'biceps_antebraco' },
                    { id: 'fb7', name: 'Prancha Abdominal + Abdominal Infra', sets: '2 a 3 séries', totalSets: 3, equip: 'Peso corporal (+ caneleira)', focus: 'Core Completo', cue: '45-60s prancha + 12-15 infra.', cadence: 'iso', subKey: 'core_prancha' }
                ]
            }]
        }
    }
};

const PANTRY_CATALOG = [
    { key: 'ovos', icon: '🥚', name: 'Ovos Inteiros', unit: '6g prot • 75 kcal /un', prot: 6, cal: 75, defaultQty: 4 },
    { key: 'frango', icon: '🍗', name: 'Frango (100g)', unit: '28g prot • 175 kcal', prot: 28, cal: 175, defaultQty: 2 },
    { key: 'arrozfeijao', icon: '🍚', name: 'Arroz + Feijão', unit: '12g prot • 350 kcal /prato', prot: 12, cal: 350, defaultQty: 2 },
    { key: 'leitepo', icon: '🥛', name: 'Leite em Pó (30g)', unit: '10g prot • 150 kcal', prot: 10, cal: 150, defaultQty: 2 },
    { key: 'pao', icon: '🍞', name: 'Pão Francês / Forma', unit: '5g prot • 140 kcal /un', prot: 5, cal: 140, defaultQty: 2 },
    { key: 'leiteliquido', icon: '🥤', name: 'Leite Líquido (200ml)', unit: '6.5g prot • 120 kcal', prot: 6.5, cal: 120, defaultQty: 1 },
    { key: 'macarrao', icon: '🍝', name: 'Macarrão Cozido (200g)', unit: '10g prot • 310 kcal', prot: 10, cal: 310, defaultQty: 0 },
    { key: 'amendoim', icon: '🥜', name: 'Pasta Amendoim (15g)', unit: '4g prot • 95 kcal /colher', prot: 4, cal: 95, defaultQty: 1 },
    { key: 'banana', icon: '🍌', name: 'Banana Prata', unit: '1.1g prot • 90 kcal /un', prot: 1.1, cal: 90, defaultQty: 1 },
    { key: 'atum', icon: '🐟', name: 'Atum / Sardinha (lata)', unit: '24g prot • 160 kcal', prot: 24, cal: 160, defaultQty: 0 }
];

const BOWL_PRESETS = {
    leve:   { label: 'Tigela Leve',    leitepo: 20, aveia: 30, banana: 1, neston: 20, nescau: 0,  condensado: 0 },
    padrao: { label: 'Papinha Padrão', leitepo: 30, aveia: 50, banana: 2, neston: 30, nescau: 10, condensado: 0 },
    monstra:{ label: 'Tigela Monstra', leitepo: 50, aveia: 80, banana: 2, neston: 50, nescau: 20, condensado: 30 }
};

const PANTRY_PRESETS = {
    economico: { ovos: 4, frango: 1, arrozfeijao: 3, leitepo: 2, pao: 2, leiteliquido: 1, macarrao: 0, amendoim: 1, banana: 2, atum: 0 },
    padrao:    { ovos: 4, frango: 2, arrozfeijao: 2, leitepo: 2, pao: 2, leiteliquido: 1, macarrao: 0, amendoim: 1, banana: 1, atum: 0 },
    bulking:   { ovos: 5, frango: 2, arrozfeijao: 3, leitepo: 3, pao: 3, leiteliquido: 2, macarrao: 1, amendoim: 2, banana: 2, atum: 1 }
};

const ANATOMY_CARDS = [
    { icon: 'fa-lungs', color: '', title: 'Peitoral Completo', sub: 'Declinada + Tradicional + Diamond', text: 'A flexão declinada joga a sobrecarga para o peito superior. Combinar com flexão tradicional (mãos a 45°) e fechada (ou crucifixo no chão) cobre todas as fibras sem supino pesado.' },
    { icon: 'fa-arrows-up-to-line', color: 'sky', title: 'Ombros (Deltoides)', sub: 'Desenvolvimento + Lateral + Arnold', text: 'Na elevação lateral, 5 kg rende muito se segurar 1s a 2s no topo sem balançar o tronco. Parciais no final (drop-set mecânico) ampliam ainda mais a largura.' },
    { icon: 'fa-bolt', color: 'amber', title: 'Tríceps Seguro', sub: 'Diamond + Banco/Dip + Coice', text: 'Flexão fechada e tríceps banco usam o próprio peso corporal como carga principal. O tríceps coice com 5 kg finaliza com pico de contração e zero desconforto articular.' },
    { icon: 'fa-shield-halved', color: '', title: 'Costas & Lombar', sub: 'Curvada + Serrote + Bird-Dog', text: 'Nas remadas, esprema as escápulas 1s a 2s no topo e puxe o cotovelo rumo ao quadril. O Bird-Dog fortalece lombar e estabilizadores com segurança.' },
    { icon: 'fa-hand-fist', color: 'purple', title: 'Bíceps & Antebraço', sub: 'Zottman + Spider + Martelo + Inversa', text: 'A Rosca Zottman trabalha bíceps na subida e antebraço na descida em 4s. A Martelo fortalece o braquial, empurrando o bíceps para cima e engrossando o braço.' },
    { icon: 'fa-person-running', color: 'rose', title: 'Pernas & Core', sub: 'Búlgaro + Sumô + Stiff + Prancha', text: 'O Búlgaro dobra a carga efetiva em uma perna só. O Stiff com 4s de descida alonga o posterior com máxima tensão. No infra, caneleiras de 4/5 kg garantem progressão real.' }
];
