import { useState, useEffect, useCallback } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { ArrowUp, ArrowDown, Trash2, Plus, Eye, EyeOff, Calendar, MapPin } from 'lucide-react'
import { fetchFormDetail } from '../../../services/attendance_forms/fetchFormDetail'
import { createForm } from '../../../services/attendance_forms/createForm'
import { updateForm } from '../../../services/attendance_forms/updateForm'
import QuestionField from './QuestionField'
import { confirmAccion, confirmGuardarCambios, toastExito } from '../../../services/alerts'
import '../../../styles/main/Sync/SyncUsuariosP.css'
import '../../../styles/main/Formularios/Formularios.css'
import '../../../styles/main/Informes/Informes.css'

const QUESTION_TYPES = [
  { value: 'texto_corto', label: 'Texto corto' },
  { value: 'texto_largo', label: 'Texto largo' },
  { value: 'numero', label: 'Número' },
  { value: 'correo', label: 'Correo' },
  { value: 'telefono', label: 'Teléfono' },
  { value: 'fecha', label: 'Fecha' },
  { value: 'seleccion_unica', label: 'Selección única' },
  { value: 'seleccion_multiple', label: 'Selección múltiple' },
  { value: 'lista_desplegable', label: 'Lista desplegable' },
  { value: 'aceptacion', label: 'Casilla de aceptación' },
]
const TYPES_WITH_OPTIONS = ['seleccion_unica', 'seleccion_multiple', 'lista_desplegable']

const DEFAULT_QUESTIONS = [
  { key: 'd1', label: 'Nombre completo', type: 'texto_corto', required: true, options: null, help_text: '' },
  { key: 'd2', label: 'Número de documento', type: 'numero', required: true, options: null, help_text: '' },
  { key: 'd3', label: 'Correo', type: 'correo', required: true, options: null, help_text: '' },
  { key: 'd4', label: 'Teléfono', type: 'telefono', required: false, options: null, help_text: '' },
  { key: 'd5', label: 'Programa / Facultad', type: 'texto_corto', required: false, options: null, help_text: '' },
]

const EMPTY_FORM = {
  title: '', description: '', event_date: '', location: '', modality: 'presencial',
  opens_at: '', closes_at: '', max_capacity: '',
}

let tmpCounter = 0
const newKey = () => `tmp-${Date.now()}-${tmpCounter++}`

// Colombia no tiene horario de verano: el offset -05:00 es fijo todo el año.
// Los <input type="datetime-local"> trabajan con texto sin zona ("YYYY-MM-DDTHH:mm"),
// así que hay que convertir explícitamente a/desde la hora de Bogotá en cada punta;
// si no, Postgres (TIMESTAMPTZ) interpreta ese texto como UTC y la hora queda corrida.
function toBogotaISO(local) {
  return local ? `${local}:00-05:00` : null
}
function toBogotaLocalInput(isoUtc) {
  if (!isoUtc) return ''
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Bogota', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hour12: false,
  }).formatToParts(new Date(isoUtc))
  const valor = (tipo) => partes.find(p => p.type === tipo).value
  return `${valor('year')}-${valor('month')}-${valor('day')}T${valor('hour')}:${valor('minute')}`
}

function toDbQuestions(questions) {
  return questions.map((q, i) => ({
    id: q.dbId,
    label: q.label,
    type: q.type,
    options: TYPES_WITH_OPTIONS.includes(q.type) ? (q.options || []) : null,
    required: !!q.required,
    help_text: q.help_text || null,
    position: i,
  }))
}

export default function FormularioEditor() {
  const { id } = useParams()
  const isEdit = !!id
  const navigate = useNavigate()

  const [form, setForm] = useState(EMPTY_FORM)
  const [questions, setQuestions] = useState(DEFAULT_QUESTIONS)
  const [loading, setLoading] = useState(isEdit)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [preview, setPreview] = useState(false)
  const [isOwner, setIsOwner] = useState(true)

  const load = useCallback(async () => {
    if (!isEdit) return
    setLoading(true)
    try {
      const detail = await fetchFormDetail(id)
      setIsOwner(!!detail.is_owner)
      setForm({
        title: detail.title || '',
        description: detail.description || '',
        event_date: toBogotaLocalInput(detail.event_date),
        location: detail.location || '',
        modality: detail.modality || 'presencial',
        opens_at: toBogotaLocalInput(detail.opens_at),
        closes_at: toBogotaLocalInput(detail.closes_at),
        max_capacity: detail.max_capacity ?? '',
      })
      setQuestions((detail.questions || []).map(q => ({
        key: `db-${q.id}`, dbId: q.id, label: q.label, type: q.type,
        required: q.required, options: q.options || null, help_text: q.help_text || '',
      })))
    } catch (e) {
      setError(e.message)
    }
    setLoading(false)
  }, [id, isEdit])

  useEffect(() => { load() }, [load])

  const handleFormChange = (e) => setForm({ ...form, [e.target.name]: e.target.value })

  const addQuestion = () => {
    setQuestions([...questions, { key: newKey(), label: '', type: 'texto_corto', required: false, options: null, help_text: '' }])
  }

  const removeQuestion = async (idx) => {
    const ok = await confirmAccion({
      title: '¿Estás seguro?',
      text: 'Se quitará esta pregunta del formulario.',
      confirmButtonText: 'Sí, quitar',
    })
    if (!ok) return
    setQuestions(questions.filter((_, i) => i !== idx))
  }

  const moveQuestion = (idx, dir) => {
    const target = idx + dir
    if (target < 0 || target >= questions.length) return
    const copy = [...questions]
    ;[copy[idx], copy[target]] = [copy[target], copy[idx]]
    setQuestions(copy)
  }

  const updateQuestion = (idx, field, value) => {
    const copy = [...questions]
    copy[idx] = { ...copy[idx], [field]: value }
    if (field === 'type' && !TYPES_WITH_OPTIONS.includes(value)) copy[idx].options = null
    if (field === 'type' && TYPES_WITH_OPTIONS.includes(value) && !copy[idx].options) copy[idx].options = []
    setQuestions(copy)
  }

  const addOption = (idx, text) => {
    if (!text.trim()) return
    const copy = [...questions]
    copy[idx] = { ...copy[idx], options: [...(copy[idx].options || []), text.trim()] }
    setQuestions(copy)
  }

  const removeOption = (idx, optIdx) => {
    const copy = [...questions]
    copy[idx] = { ...copy[idx], options: copy[idx].options.filter((_, i) => i !== optIdx) }
    setQuestions(copy)
  }

  const handleSave = async () => {
    if (!form.title.trim()) { setError('El título es obligatorio.'); return }
    if (questions.some(q => !q.label.trim())) { setError('Toda pregunta debe tener un texto.'); return }
    if (questions.some(q => TYPES_WITH_OPTIONS.includes(q.type) && (!q.options || q.options.length < 2))) {
      setError('Las preguntas de selección necesitan al menos 2 opciones.')
      return
    }
    if (!isEdit) {
      const decision = await confirmGuardarCambios({ title: '¿Guardar el formulario nuevo?' })
      if (decision === 'cancel') return
      if (decision === 'discard') { navigate('/formularios'); return }
    }
    setSaving(true)
    setError('')
    try {
      const payload = {
        ...form,
        event_date: toBogotaISO(form.event_date),
        opens_at: toBogotaISO(form.opens_at),
        closes_at: toBogotaISO(form.closes_at),
        max_capacity: form.max_capacity === '' ? null : Number(form.max_capacity),
        questions: toDbQuestions(questions),
      }
      await (isEdit ? updateForm(id, payload) : createForm(payload))
      toastExito(isEdit ? 'Formulario actualizado' : 'Formulario creado')
      navigate('/formularios')
    } catch (e) {
      setError(e.message)
    }
    setSaving(false)
  }

  if (loading) return <div className="sync-page"><div className="loading-box"><span className="loader"></span><span>Cargando...</span></div></div>

  if (isEdit && !isOwner) {
    return (
      <div className="sync-page onix-root">
        <div className="sync-error">No tienes permiso para editar este formulario — solo el creador puede hacerlo.</div>
        <button className="btn-secondary" onClick={() => navigate(`/formularios/${id}/inscritos`)}>Ver inscritos</button>
      </div>
    )
  }

  return (
    <div className="sync-page onix-root">
      <div className="sync-page-header">
        <h2>{isEdit ? 'Editar Formulario' : 'Crear Formulario'}</h2>
        <div className="action-btns">
          <button className="btn-secondary" onClick={() => setPreview(p => !p)}>
            {preview ? <EyeOff size={14} /> : <Eye size={14} />} {preview ? 'Ocultar vista previa' : 'Vista previa'}
          </button>
          <button className="btn-secondary" onClick={() => navigate('/formularios')}>Cancelar</button>
          <button className="btn-primary" onClick={handleSave} disabled={saving}>{saving ? 'Guardando...' : 'Guardar'}</button>
        </div>
      </div>

      {error && <div className="sync-error">{error}</div>}

      {preview ? (
        <div className="form-preview-box">
          <h1 style={{ fontSize: '1.3rem', marginBottom: 4 }}>{form.title || 'Título del formulario'}</h1>
          {form.description && <p className="public-form-description">{form.description}</p>}
          <div className="form-meta">
            {form.event_date && <span><Calendar size={14} /> {new Date(form.event_date).toLocaleString('es-CO')}</span>}
            {form.location && <span><MapPin size={14} /> {form.location}</span>}
            {form.max_capacity && <span>Cupo: {form.max_capacity}</span>}
          </div>
          <div className="public-form-body">
            {questions.map(q => <QuestionField key={q.key} question={q} value={undefined} onChange={() => {}} disabled />)}
          </div>
        </div>
      ) : (
        <>
          <div className="modal-form" style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 12, padding: 20 }}>
            <div className="modal-section-title">Datos del formulario</div>
            <div className="modal-field">
              <label htmlFor="ff-title">Título *</label>
              <input id="ff-title" name="title" value={form.title} onChange={handleFormChange} placeholder="Ej. Charla de bienvenida 2026-1" />
            </div>
            <div className="modal-field">
              <label htmlFor="ff-description">Descripción</label>
              <input id="ff-description" name="description" value={form.description} onChange={handleFormChange} />
            </div>
            <div className="modal-row">
              <div className="modal-field">
                <label htmlFor="ff-event_date">Fecha y hora del evento</label>
                <input id="ff-event_date" type="datetime-local" name="event_date" value={form.event_date} onChange={handleFormChange} />
              </div>
              <div className="modal-field">
                <label htmlFor="ff-modality">Lugar / modalidad</label>
                <select id="ff-modality" name="modality" value={form.modality} onChange={handleFormChange}>
                  <option value="presencial">Presencial</option>
                  <option value="virtual">Virtual</option>
                </select>
              </div>
            </div>
            <div className="modal-field">
              <label htmlFor="ff-location">Lugar (dirección o link de la sesión)</label>
              <input id="ff-location" name="location" value={form.location} onChange={handleFormChange} />
            </div>
            <div className="modal-row">
              <div className="modal-field">
                <label htmlFor="ff-opens_at">Apertura (opcional)</label>
                <input id="ff-opens_at" type="datetime-local" name="opens_at" value={form.opens_at} onChange={handleFormChange} />
              </div>
              <div className="modal-field">
                <label htmlFor="ff-closes_at">Cierre (opcional)</label>
                <input id="ff-closes_at" type="datetime-local" name="closes_at" value={form.closes_at} onChange={handleFormChange} />
              </div>
              <div className="modal-field">
                <label htmlFor="ff-max_capacity">Cupo máximo (opcional)</label>
                <input id="ff-max_capacity" type="number" min="1" name="max_capacity" value={form.max_capacity} onChange={handleFormChange} />
              </div>
            </div>
          </div>

          <div className="modal-section-title" style={{ marginTop: 20 }}>Preguntas</div>
          <div className="question-builder">
            {questions.map((q, idx) => (
              <div className="question-card" key={q.key}>
                <div className="question-card-head">
                  <div className="question-reorder">
                    <button onClick={() => moveQuestion(idx, -1)} disabled={idx === 0} title="Subir" aria-label={`Subir pregunta ${idx + 1}`}><ArrowUp size={12} /></button>
                    <button onClick={() => moveQuestion(idx, 1)} disabled={idx === questions.length - 1} title="Bajar" aria-label={`Bajar pregunta ${idx + 1}`}><ArrowDown size={12} /></button>
                  </div>
                  <div className="modal-field">
                    <label htmlFor={`ff-q${idx}-texto`}>Pregunta</label>
                    <input id={`ff-q${idx}-texto`} value={q.label} onChange={e => updateQuestion(idx, 'label', e.target.value)} placeholder="Texto de la pregunta" />
                  </div>
                  <div className="modal-field question-type-field">
                    <label htmlFor={`ff-q${idx}-tipo`}>Tipo</label>
                    <select id={`ff-q${idx}-tipo`} value={q.type} onChange={e => updateQuestion(idx, 'type', e.target.value)}>
                      {QUESTION_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                    </select>
                  </div>
                  <label className="question-required-toggle">
                    <input type="checkbox" checked={!!q.required} onChange={e => updateQuestion(idx, 'required', e.target.checked)} />
                    Obligatoria
                  </label>
                  <button className="btn-icon btn-icon-delete question-remove-btn" title="Quitar pregunta" onClick={() => removeQuestion(idx)}>
                    <Trash2 size={14} />
                  </button>
                </div>

                <div className="modal-field">
                  <label htmlFor={`ff-q${idx}-ayuda`}>Texto de ayuda (opcional){q.type === 'aceptacion' ? ' — se muestra junto a la casilla' : ''}</label>
                  <input id={`ff-q${idx}-ayuda`} value={q.help_text} onChange={e => updateQuestion(idx, 'help_text', e.target.value)} />
                </div>

                {TYPES_WITH_OPTIONS.includes(q.type) && (
                  <OptionsEditor
                    options={q.options || []}
                    onAdd={(text) => addOption(idx, text)}
                    onRemove={(optIdx) => removeOption(idx, optIdx)}
                  />
                )}
              </div>
            ))}
          </div>
          <button className="btn-secondary add-question-bar" onClick={addQuestion}>
            <Plus size={14} /> Agregar pregunta
          </button>
        </>
      )}
    </div>
  )
}

function OptionsEditor({ options, onAdd, onRemove }) {
  const [text, setText] = useState('')
  return (
    <div className="question-options">
      {options.map((opt, i) => (
        <span className="option-chip" key={`${opt}-${i}`}>
          {opt}
          <button type="button" aria-label={`Quitar opción ${opt}`} onClick={() => onRemove(i)}>✕</button>
        </span>
      ))}
      <div className="option-add-input">
        <input aria-label="Nueva opción" value={text} onChange={e => setText(e.target.value)} placeholder="Nueva opción"
          onKeyDown={e => { if (e.key === 'Enter') { onAdd(text); setText('') } }} />
        <button className="btn-secondary" onClick={() => { onAdd(text); setText('') }}>Agregar</button>
      </div>
    </div>
  )
}
