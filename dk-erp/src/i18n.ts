export type Lang = 'pt' | 'es' | 'en';

const D: Record<string, [string, string, string]> = {
  // geral
  app_sub: ['Sistema de gestão', 'Sistema de gestión', 'Management system'],
  save: ['Salvar', 'Guardar', 'Save'], cancel: ['Cancelar', 'Cancelar', 'Cancel'], del: ['Excluir', 'Eliminar', 'Delete'],
  edit: ['Editar', 'Editar', 'Edit'], new: ['Novo', 'Nuevo', 'New'], search: ['Buscar…', 'Buscar…', 'Search…'],
  export: ['Exportar CSV', 'Exportar CSV', 'Export CSV'], close: ['Fechar', 'Cerrar', 'Close'], all: ['Todos', 'Todos', 'All'],
  confirm_del: ['Excluir este registro? Esta ação não pode ser desfeita.', '¿Eliminar este registro? Esta acción no se puede deshacer.', 'Delete this record? This cannot be undone.'],
  saved: ['Salvo', 'Guardado', 'Saved'], deleted: ['Excluído', 'Eliminado', 'Deleted'],
  perm_denied: ['Você não tem permissão para esta ação.', 'No tienes permiso para esta acción.', 'You do not have permission for this action.'],
  empty: ['Nenhum registro ainda.', 'Aún no hay registros.', 'No records yet.'],
  loading: ['Carregando…', 'Cargando…', 'Loading…'], demo: ['DEMO', 'DEMO', 'DEMO'], required: ['obrigatório', 'obligatorio', 'required'],
  logout: ['Sair', 'Salir', 'Sign out'], yes: ['Sim', 'Sí', 'Yes'], no: ['Não', 'No', 'No'], none: ['—', '—', '—'],
  actions: ['Ações', 'Acciones', 'Actions'], details: ['Detalhes', 'Detalles', 'Details'], notes: ['Observações', 'Observaciones', 'Notes'],
  name: ['Nome', 'Nombre', 'Name'], email: ['E-mail', 'Email', 'Email'], phone: ['Telefone', 'Teléfono', 'Phone'], status: ['Status', 'Estado', 'Status'],
  created: ['Criado em', 'Creado el', 'Created'], department: ['Departamento', 'Departamento', 'Department'], client: ['Cliente', 'Cliente', 'Client'],
  priority: ['Prioridade', 'Prioridad', 'Priority'], due: ['Prazo', 'Plazo', 'Due'], description: ['Descrição', 'Descripción', 'Description'],
  title: ['Título', 'Título', 'Title'], category: ['Categoria', 'Categoría', 'Category'], date: ['Data', 'Fecha', 'Date'], value: ['Valor', 'Valor', 'Value'],
  responsible: ['Responsável', 'Responsable', 'Owner'], location: ['Local', 'Lugar', 'Location'], phase_soon: ['Disponível na Fase', 'Disponible en la Fase', 'Available in Phase'],
  // menu
  m_dashboard: ['Painel', 'Panel', 'Dashboard'], m_secretariat: ['Secretaria', 'Secretaría', 'Front office'], m_tasks: ['Tarefas', 'Tareas', 'Tasks'],
  m_clients: ['Clientes', 'Clientes', 'Clients'], m_admin: ['Administração', 'Administración', 'Administration'], m_org: ['Organograma', 'Organigrama', 'Org chart'],
  m_users: ['Usuários e permissões', 'Usuarios y permisos', 'Users & permissions'], m_soon: ['Próximas fases', 'Próximas fases', 'Next phases'],
  // login
  login_title: ['Entrar no sistema', 'Entrar en el sistema', 'Sign in'], password: ['Senha', 'Contraseña', 'Password'],
  login_btn: ['Entrar', 'Entrar', 'Sign in'], signup_btn: ['Criar conta', 'Crear cuenta', 'Create account'],
  have_invite: ['Recebeu um convite? Crie sua conta com o mesmo e-mail.', '¿Recibiste una invitación? Crea tu cuenta con el mismo email.', 'Invited? Create your account with the same email.'],
  forgot: ['Esqueci a senha', 'Olvidé mi contraseña', 'Forgot password'], reset_sent: ['Enviamos um e-mail para redefinir a senha.', 'Te enviamos un email para restablecer la contraseña.', 'We sent you a password reset email.'],
  check_email: ['Conta criada. Se pedido, confirme o e-mail e depois entre.', 'Cuenta creada. Si se solicita, confirma el email y luego entra.', 'Account created. Confirm your email if asked, then sign in.'],
  no_access: ['Sua conta ainda não tem acesso', 'Tu cuenta aún no tiene acceso', 'Your account has no access yet'],
  no_access_txt: ['Peça à direção para cadastrar este e-mail em Usuários e permissões:', 'Pide a la dirección que registre este email en Usuarios y permisos:', 'Ask management to add this email in Users & permissions:'],
  new_password: ['Nova senha', 'Nueva contraseña', 'New password'], set_password: ['Definir nova senha', 'Definir nueva contraseña', 'Set new password'],
  // painel
  good_morning: ['Bom dia', 'Buenos días', 'Good morning'], good_afternoon: ['Boa tarde', 'Buenas tardes', 'Good afternoon'], good_evening: ['Boa noite', 'Buenas noches', 'Good evening'],
  k_inbox: ['Pedidos em aberto', 'Solicitudes abiertas', 'Open requests'], k_tasks: ['Tarefas pendentes', 'Tareas pendientes', 'Open tasks'],
  k_overdue: ['Tarefas atrasadas', 'Tareas atrasadas', 'Overdue tasks'], k_approval: ['Aguardando aprovação', 'Esperando aprobación', 'Awaiting approval'],
  k_clients: ['Clientes ativos', 'Clientes activos', 'Active clients'], k_leads: ['Novos leads (30 dias)', 'Nuevos leads (30 días)', 'New leads (30 days)'],
  k_contracts: ['Contratos ativos', 'Contratos activos', 'Active contracts'], k_expiring: ['Contratos a vencer', 'Contratos por vencer', 'Contracts expiring'],
  alerts: ['Alertas', 'Alertas', 'Alerts'], no_alerts: ['Nada urgente agora.', 'Nada urgente ahora.', 'Nothing urgent right now.'],
  upcoming: ['Próximos 7 dias', 'Próximos 7 días', 'Next 7 days'], no_events: ['Sem compromissos.', 'Sin compromisos.', 'No events.'],
  by_dept: ['Tarefas abertas por departamento', 'Tareas abiertas por departamento', 'Open tasks by department'],
  recent_inbox: ['Últimos pedidos', 'Últimas solicitudes', 'Latest requests'],
  finance_soon: ['Faturamento, despesas, lucro e fluxo de caixa entram com o módulo Financeiro (Fase 2). Nenhum número é estimado.', 'Facturación, gastos, beneficio y flujo de caja llegan con el módulo de Finanzas (Fase 2). No se estima ningún número.', 'Revenue, expenses, profit and cash flow arrive with the Finance module (Phase 2). No number is estimated.'],
  a_overdue: ['Tarefa atrasada', 'Tarea atrasada', 'Overdue task'], a_contract: ['Contrato vence em', 'Contrato vence el', 'Contract ends'], a_urgent: ['Pedido urgente', 'Solicitud urgente', 'Urgent request'],
  a_approval: ['Aguardando sua aprovação', 'Esperando tu aprobación', 'Awaiting your approval'],
  // secretaria
  inbox: ['Caixa de entrada', 'Bandeja de entrada', 'Inbox'], agenda: ['Agenda', 'Agenda', 'Calendar'], correspondence: ['Correspondência', 'Correspondencia', 'Mail log'],
  routing: ['Encaminhamento', 'Enrutamiento', 'Routing'], new_request: ['Registrar pedido', 'Registrar solicitud', 'Log request'],
  channel: ['Canal', 'Canal', 'Channel'], subject: ['Assunto', 'Asunto', 'Subject'], from: ['De (nome)', 'De (nombre)', 'From (name)'],
  auto_route_hint: ['Deixe o departamento em branco para o sistema encaminhar sozinho pelo texto.', 'Deja el departamento vacío para que el sistema lo enrute solo por el texto.', 'Leave department blank to auto-route by text.'],
  routed_to: ['Encaminhado para', 'Enrutado a', 'Routed to'], auto: ['automático', 'automático', 'automatic'],
  keywords: ['Palavras-chave (separe por vírgula)', 'Palabras clave (separa con coma)', 'Keywords (comma separated)'],
  starts: ['Início', 'Inicio', 'Starts'], ends: ['Fim', 'Fin', 'Ends'], kind: ['Tipo', 'Tipo', 'Type'], direction: ['Sentido', 'Sentido', 'Direction'],
  counterpart: ['Remetente / destinatário', 'Remitente / destinatario', 'Sender / recipient'], carrier: ['Transportadora', 'Transportista', 'Carrier'], tracking: ['Rastreio', 'Seguimiento', 'Tracking'],
  // tarefas
  list: ['Lista', 'Lista', 'List'], kanban: ['Kanban', 'Kanban', 'Kanban'], mine: ['Minhas', 'Mías', 'Mine'],
  requires_approval: ['Exige aprovação', 'Requiere aprobación', 'Requires approval'], approve: ['Aprovar', 'Aprobar', 'Approve'], approved: ['Aprovada', 'Aprobada', 'Approved'],
  comments: ['Comentários', 'Comentarios', 'Comments'], add_comment: ['Comentar', 'Comentar', 'Comment'], history: ['Histórico', 'Historial', 'History'],
  from_request: ['Criada a partir do pedido', 'Creada a partir de la solicitud', 'Created from request'],
  // clientes
  contacts: ['Contatos', 'Contactos', 'Contacts'], tax_id: ['NIF / CNPJ', 'NIF / CIF', 'Tax ID'], sector: ['Setor', 'Sector', 'Industry'], city: ['Cidade', 'Ciudad', 'City'],
  country: ['País', 'País', 'Country'], address: ['Endereço', 'Dirección', 'Address'], website: ['Site', 'Web', 'Website'], role: ['Cargo', 'Cargo', 'Role'], legal_name: ['Razão social', 'Razón social', 'Legal name'],
  // admin
  contracts: ['Contratos', 'Contratos', 'Contracts'], suppliers: ['Fornecedores', 'Proveedores', 'Suppliers'], assets: ['Patrimônio', 'Patrimonio', 'Assets'], documents: ['Documentos', 'Documentos', 'Documents'],
  counterparty: ['Contraparte', 'Contraparte', 'Counterparty'], start: ['Início', 'Inicio', 'Start'], end: ['Fim', 'Fin', 'End'], notice_days: ['Aviso (dias antes)', 'Aviso (días antes)', 'Notice (days before)'],
  rating: ['Avaliação (1–5)', 'Valoración (1–5)', 'Rating (1–5)'], contact_name: ['Contato', 'Contacto', 'Contact'], serial: ['Nº de série', 'Nº de serie', 'Serial'],
  purchase_date: ['Data de compra', 'Fecha de compra', 'Purchase date'], folder: ['Pasta', 'Carpeta', 'Folder'], reference: ['Referência / link', 'Referencia / enlace', 'Reference / link'], expires: ['Validade', 'Caducidad', 'Expires'],
  docs_hint: ['Registro de documentos. O envio de arquivos (PDF, Excel, imagens) entra na Fase 2; por enquanto guarde o link ou a referência.', 'Registro de documentos. La subida de archivos (PDF, Excel, imágenes) llega en la Fase 2; por ahora guarda el enlace o la referencia.', 'Document register. File upload arrives in Phase 2; for now store the link or reference.'],
  // organograma / usuários
  positions: ['Cargos', 'Cargos', 'Positions'], level: ['Nível', 'Nivel', 'Level'], holders: ['Ocupantes', 'Ocupantes', 'Holders'], vacant: ['vago', 'vacante', 'vacant'],
  new_position: ['Novo cargo', 'Nuevo cargo', 'New position'], active: ['Ativo', 'Activo', 'Active'], inactive: ['Inativo', 'Inactivo', 'Inactive'],
  members: ['Colaboradores', 'Colaboradores', 'People'], roles: ['Papéis', 'Roles', 'Roles'], matrix: ['Permissões', 'Permisos', 'Permissions'], audit: ['Auditoria', 'Auditoría', 'Audit log'],
  demo_data: ['Dados de demonstração', 'Datos de demostración', 'Demo data'], invite: ['Convidar colaborador', 'Invitar colaborador', 'Invite person'],
  invite_hint: ['A pessoa cria a conta com este e-mail na tela de login e o acesso é ligado automaticamente.', 'La persona crea su cuenta con este email en la pantalla de acceso y el acceso se vincula automáticamente.', 'The person signs up with this email and access links automatically.'],
  owner: ['Dono', 'Propietario', 'Owner'], linked: ['Conta ligada', 'Cuenta vinculada', 'Linked'], pending_signup: ['Aguardando criar conta', 'Esperando crear cuenta', 'Awaiting sign-up'],
  new_role: ['Novo papel', 'Nuevo rol', 'New role'], module: ['Módulo', 'Módulo', 'Module'],
  load_demo: ['Carregar dados de demonstração', 'Cargar datos de demostración', 'Load demo data'], clear_demo: ['Apagar dados de demonstração', 'Borrar datos de demostración', 'Delete demo data'],
  demo_hint: ['Os registros de demonstração ficam marcados como DEMO e podem ser apagados de uma vez sem tocar nos dados reais.', 'Los registros de demostración se marcan como DEMO y se pueden borrar de una vez sin tocar los datos reales.', 'Demo records are marked DEMO and can be deleted at once without touching real data.'],
  company: ['Empresa', 'Empresa', 'Company'], actor: ['Quem', 'Quién', 'Who'], when: ['Quando', 'Cuándo', 'When'], table: ['Tabela', 'Tabla', 'Table'], op: ['Operação', 'Operación', 'Operation'],
};

const ENUMS: Record<string, Record<string, [string, string, string]>> = {
  task_status: { pending: ['Pendente', 'Pendiente', 'Pending'], in_progress: ['Em andamento', 'En curso', 'In progress'], waiting_approval: ['Aguardando aprovação', 'Esperando aprobación', 'Awaiting approval'], waiting_third: ['Aguardando terceiros', 'Esperando a terceros', 'Waiting on others'], done: ['Concluída', 'Completada', 'Done'], cancelled: ['Cancelada', 'Cancelada', 'Cancelled'] },
  priority: { low: ['Baixa', 'Baja', 'Low'], medium: ['Média', 'Media', 'Medium'], high: ['Alta', 'Alta', 'High'], urgent: ['Urgente', 'Urgente', 'Urgent'] },
  inbox_status: { new: ['Novo', 'Nuevo', 'New'], routed: ['Encaminhado', 'Enrutado', 'Routed'], in_progress: ['Em andamento', 'En curso', 'In progress'], done: ['Concluído', 'Completado', 'Done'], archived: ['Arquivado', 'Archivado', 'Archived'] },
  channel: { phone: ['Telefone', 'Teléfono', 'Phone'], email: ['E-mail', 'Email', 'Email'], in_person: ['Presencial', 'Presencial', 'In person'], web: ['Site', 'Web', 'Web'], whatsapp: ['WhatsApp', 'WhatsApp', 'WhatsApp'], mail: ['Correio', 'Correo postal', 'Mail'], other: ['Outro', 'Otro', 'Other'] },
  client_status: { lead: ['Lead', 'Lead', 'Lead'], active: ['Ativo', 'Activo', 'Active'], inactive: ['Inativo', 'Inactivo', 'Inactive'] },
  client_kind: { company: ['Empresa', 'Empresa', 'Company'], person: ['Pessoa', 'Persona', 'Person'] },
  event_kind: { meeting: ['Reunião', 'Reunión', 'Meeting'], call: ['Ligação', 'Llamada', 'Call'], visit: ['Visita', 'Visita', 'Visit'], travel: ['Viagem', 'Viaje', 'Trip'], deadline: ['Prazo', 'Plazo', 'Deadline'], other: ['Outro', 'Otro', 'Other'] },
  direction: { in: ['Recebida', 'Recibida', 'Incoming'], out: ['Enviada', 'Enviada', 'Outgoing'] },
  corr_status: { registered: ['Registrada', 'Registrada', 'Logged'], forwarded: ['Encaminhada', 'Reenviada', 'Forwarded'], answered: ['Respondida', 'Respondida', 'Answered'], archived: ['Arquivada', 'Archivada', 'Archived'] },
  contract_status: { draft: ['Rascunho', 'Borrador', 'Draft'], active: ['Ativo', 'Activo', 'Active'], expired: ['Vencido', 'Vencido', 'Expired'], terminated: ['Encerrado', 'Rescindido', 'Terminated'] },
  counterparty_type: { client: ['Cliente', 'Cliente', 'Client'], supplier: ['Fornecedor', 'Proveedor', 'Supplier'], employee: ['Colaborador', 'Empleado', 'Employee'], other: ['Outro', 'Otro', 'Other'] },
  asset_status: { in_use: ['Em uso', 'En uso', 'In use'], stored: ['Guardado', 'Almacenado', 'Stored'], maintenance: ['Em manutenção', 'En mantenimiento', 'Under maintenance'], retired: ['Baixado', 'De baja', 'Retired'] },
  folder: { direction: ['Direção', 'Dirección', 'Management'], admin: ['Administração', 'Administración', 'Administration'], finance: ['Financeiro', 'Finanzas', 'Finance'], clients: ['Clientes', 'Clientes', 'Clients'], suppliers: ['Fornecedores', 'Proveedores', 'Suppliers'], hr: ['Recursos Humanos', 'Recursos Humanos', 'HR'], sales: ['Comercial', 'Comercial', 'Sales'], marketing: ['Marketing', 'Marketing', 'Marketing'], engineering: ['Engenharia', 'Ingeniería', 'Engineering'], maintenance: ['Manutenção', 'Mantenimiento', 'Maintenance'], automation: ['Automação', 'Automatización', 'Automation'], projects: ['Projetos', 'Proyectos', 'Projects'], legal: ['Jurídico', 'Jurídico', 'Legal'], it: ['Tecnologia', 'Tecnología', 'IT'] },
  action: { view: ['Visualizar', 'Ver', 'View'], create: ['Criar', 'Crear', 'Create'], edit: ['Editar', 'Editar', 'Edit'], delete: ['Excluir', 'Eliminar', 'Delete'], approve: ['Aprovar', 'Aprobar', 'Approve'], export: ['Exportar', 'Exportar', 'Export'], admin: ['Administrar', 'Administrar', 'Admin'] },
  module: { dashboard: ['Painel', 'Panel', 'Dashboard'], secretariat: ['Secretaria', 'Secretaría', 'Front office'], tasks: ['Tarefas', 'Tareas', 'Tasks'], clients: ['Clientes', 'Clientes', 'Clients'], admin: ['Administração', 'Administración', 'Administration'], users: ['Usuários e organograma', 'Usuarios y organigrama', 'Users & org chart'], audit: ['Auditoria', 'Auditoría', 'Audit log'] },
  level: { '1': ['Diretor-geral', 'Director general', 'CEO'], '2': ['Diretor de departamento', 'Director de departamento', 'Department director'], '3': ['Gerente', 'Gerente', 'Manager'], '4': ['Supervisor', 'Supervisor', 'Supervisor'], '5': ['Coordenador', 'Coordinador', 'Coordinator'], '6': ['Técnico / especialista', 'Técnico / especialista', 'Technician / specialist'], '7': ['Assistente administrativo', 'Asistente administrativo', 'Admin assistant'] },
};

const idx = (l: Lang) => (l === 'pt' ? 0 : l === 'es' ? 1 : 2);
export const tr = (l: Lang) => (k: string) => (D[k] ? D[k][idx(l)] : k);
export const en = (l: Lang) => (group: string, v: string | null | undefined) => (v == null ? '—' : ENUMS[group]?.[v]?.[idx(l)] ?? v);
export const enumOptions = (l: Lang, group: string) => Object.entries(ENUMS[group]).map(([value, labels]) => ({ value, label: labels[idx(l)] }));
export const deptName = (l: Lang, d: any) => (!d ? '—' : l === 'pt' ? d.name_pt : l === 'es' ? d.name_es : d.name_en);
export const locale = (l: Lang) => (l === 'pt' ? 'pt-BR' : l === 'es' ? 'es-ES' : 'en-GB');
export const fmtDate = (l: Lang, d: string | null) => (d ? new Date(d.length === 10 ? d + 'T12:00:00' : d).toLocaleDateString(locale(l)) : '—');
export const fmtDateTime = (l: Lang, d: string | null) => (d ? new Date(d).toLocaleString(locale(l), { dateStyle: 'short', timeStyle: 'short', timeZone: 'Europe/Madrid' }) : '—');
export const fmtMoney = (l: Lang, v: number | null, cur = 'EUR') => (v == null ? '—' : new Intl.NumberFormat(locale(l), { style: 'currency', currency: cur }).format(Number(v)));
export function detectLang(): Lang {
  const s = localStorage.getItem('dk_erp_lang') as Lang | null;
  if (s === 'pt' || s === 'es' || s === 'en') return s;
  const n = (navigator.language || 'es').slice(0, 2);
  return n === 'pt' ? 'pt' : n === 'en' ? 'en' : 'es';
}
