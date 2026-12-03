import type {
  TaskOrigin,
  TaskPriority,
  TaskStatus,
  WorkSignalKind,
} from '@chat-crm/contracts'

/** User-facing Spanish copy of Mi trabajo (code stays in English). */

export const TASK_STATUS_LABEL: Record<TaskStatus, string> = {
  open: 'Abierta',
  in_progress: 'En curso',
  done: 'Completada',
  cancelled: 'Cancelada',
  transferred: 'Transferida',
}

export const TASK_ORIGIN_LABEL: Record<TaskOrigin, string> = {
  ticket: 'Chat',
  manual: 'Manual',
}

export const TASK_PRIORITY_LABEL: Record<TaskPriority, string> = {
  low: 'Baja',
  medium: 'Media',
  high: 'Alta',
  urgent: 'Urgente',
}

export const SIGNAL_LABEL: Record<WorkSignalKind, string> = {
  unassigned: 'Sin asignar',
  needs_response: 'Falta responder',
  window_expiring: 'Ventana por vencer',
}

export const SIGNAL_HINT: Record<WorkSignalKind, string> = {
  unassigned: 'Chats en la cola esperando a alguien',
  needs_response: 'El cliente escribió y espera respuesta',
  window_expiring: 'La ventana de respuesta cierra pronto',
}

export const copy = {
  title: 'Tareas',
  description: 'Tus tareas y los tickets de tus chats en un solo lugar.',
  tabMine: 'Mi trabajo',
  tabTeam: 'Equipo',
  teamDescription: 'Tareas y tickets de todo el equipo.',
  allAgents: 'Todos los agentes',
  agentFilter: 'Filtrar por agente',
  signalsTitle: 'Avisos',
  signalsEmpty: 'Todo al día: no hay chats esperando.',
  signalsError: 'No se pudieron cargar los avisos.',
  tasksTitle: 'Tareas',
  tasksEmpty: 'No hay tareas aquí.',
  tasksEmptyHint: 'Crea una tarea para no perder un seguimiento.',
  tasksError: 'No se pudieron cargar las tareas.',
  filterOpen: 'Abiertas',
  filterDone: 'Completadas',
  filterAll: 'Todas',
  newTask: 'Nueva tarea',
  editTask: 'Editar tarea',
  openChat: 'Abrir chat',
  take: 'Tomar',
  complete: 'Completar',
  completed: 'Tarea completada',
  reopen: 'Reabrir',
  cancel: 'Cancelar tarea',
  cancelled: 'Tarea cancelada',
  edit: 'Editar',
  overdue: 'Vencida',
  noDue: 'Sin fecha',
  assignee: 'Responsable',
  linked: 'Vínculo',
  due: 'Vence',
  priority: 'Prioridad',
  status: 'Estado',
  task: 'Tarea',
  me: 'Yo',
  saveError: 'No se pudo guardar la tarea. Inténtalo de nuevo.',
  created: 'Tarea creada',
  saved: 'Tarea actualizada',
  takeError: 'No se pudo tomar el chat',
  taken: 'Chat asignado a tu nombre',

  // Tabs and table
  tabTasks: 'Tareas',
  tabSignals: 'Avisos',
  scopeMine: 'Mis tareas',
  scopeTeam: 'Equipo',
  searchPlaceholder: 'Buscar por título o cliente',
  filterStatus: 'Estado',
  filterPriority: 'Prioridad',
  filterAssignee: 'Responsable',
  filterOrigin: 'Origen',
  filterOverdue: 'Vencidas',
  allStatuses: 'Todas',
  statusPending: 'Pendientes',
  originTicket: 'Tickets de chat',
  originManual: 'Tareas internas',
  columnCustomer: 'Cliente / chat',
  columnUpdated: 'Actualizado',
  columnOrigin: 'Origen',
  noLink: 'Sin vínculo',
  noAssignee: 'Sin responsable',
  tableEmpty: 'No hay tareas con estos filtros.',
  tableEmptyHint: 'Prueba con otros filtros o crea una tarea.',
  resetFilters: 'Limpiar filtros',

  // Ticket / detail dialog
  taskView: 'Detalle de la tarea',
  resolution: 'Resolución',
  resolutionPlaceholder: 'Cómo concluyó, qué se hizo, qué quedó pendiente…',
  resolutionHint: 'Se guarda como historial del cliente.',
  completePrompt: '¿Cómo concluyó esta tarea?',
  confirmComplete: 'Completar tarea',
  transferHint:
    'Este ticket sigue al chat: para cambiar el responsable, transfiere el chat.',
  createdAt: 'Creada',
  completedBy: 'Completada por',
  linkChat: 'Abrir chat',
  linkCustomer: 'Ver cliente',
  editTaskShort: 'Editar',
  noResolution: 'Sin resolución registrada.',
  reopenTicketHint: 'El historial del chat queda en el ticket anterior.',

  // Customer picker
  customerLabel: 'Cliente relacionado',
  chooseCustomer: 'Vincular cliente',
  searchCustomer: 'Buscar por nombre, teléfono o email…',
  noCustomerResults: 'No se encontró ningún cliente.',
  createCustomer: 'Crear cliente',
  newCustomerName: 'Nombre visible',
  newCustomerPhone: 'Teléfono',
  newCustomerCreate: 'Crear y vincular',
  customerExists: 'Ese teléfono ya existe en el sistema.',
  customerSearchError: 'No se pudieron buscar clientes.',

  // Form
  formTitle: 'Título',
  formTitlePlaceholder: 'Qué hay que hacer',
  formDescription: 'Descripción',
  formDue: 'Fecha límite',
  formDuePlaceholder: 'Mañana, en 2 días, 15 dic…',
  duePreview: (date: string) => `Se guardará para ${date}.`,
  dueEmptyPreview: 'Sin fecha límite.',
  pickDate: 'Elegir fecha',
  clearDate: 'Quitar fecha',
  formPriority: 'Prioridad',
  formAssignee: 'Asignar a',
  formLinkedChat: (name: string) => `Vinculada al chat con ${name}`,
  create: 'Crear tarea',
  save: 'Guardar',
} as const

/** Badge tint per priority (theme tokens only). */
export const PRIORITY_TINT: Record<TaskPriority, string> = {
  low: 'text-muted-foreground',
  medium: 'text-foreground',
  high: 'text-foreground font-semibold',
  urgent: 'text-destructive font-semibold',
}
