import { useEffect, useState } from 'react'
import { Send } from 'lucide-react'
import { fetchSettings } from '../../../services/settings/fetchSettings'
import { saveSetting } from '../../../services/settings/saveSetting'
import { probarCorreo } from '../../../services/settings/probarCorreo'
import { alertError, toastExito } from '../../../services/alerts'

// Envío de correos de todo el hub (services/correo/enviarCorreo.js en la API).
// Tres métodos, según lo que entregue infraestructura de AWS. Las contraseñas y
// claves se guardan cifradas y la API nunca las devuelve.
const METODOS = {
  smtp:       { label: 'SMTP (p. ej. SMTP de Amazon SES)', ayuda: 'Servidor, puerto, usuario y contraseña SMTP. En SES se generan en "SMTP settings > Create SMTP credentials".' },
  ses_claves: { label: 'API de Amazon SES con claves', ayuda: 'Región y las claves (Access Key ID y Secret Access Key) de un usuario IAM con permiso ses:SendEmail.' },
  ses_rol:    { label: 'API de Amazon SES con el rol del servidor', ayuda: 'Solo la región: la API usa el permiso ses:SendEmail del rol de la tarea de ECS. No funciona en local.' },
}
const SECRETOS = ['smtp_password', 'aws_secret_access_key']
const VACIO = {
  metodo: '', activo: false, remitente: '', remitente_nombre: 'Bravo Hub', responder_a: '',
  smtp_host: '', smtp_puerto: '587', smtp_usuario: '', smtp_password: '',
  aws_region: 'us-east-1', aws_access_key_id: '', aws_secret_access_key: '', aws_configuration_set: '',
}

export default function TabCorreo() {
  const [form, setForm] = useState(VACIO)
  const [secretos, setSecretos] = useState({}) // { clave: { configurado, ultimos } }
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [para, setPara] = useState('')
  const [probando, setProbando] = useState(false)

  const cargar = () => fetchSettings('correo')
    .then(settings => {
      const valores = {}
      const sec = {}
      ;(settings || []).forEach(s => {
        if (s.secreto) sec[s.clave] = s.secreto
        else valores[s.clave] = s.valor
      })
      setForm({ ...VACIO, ...valores, smtp_password: '', aws_secret_access_key: '' })
      setSecretos(sec)
    })

  useEffect(() => {
    cargar().catch(e => alertError(e.message)).finally(() => setLoading(false))
  }, [])

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value })

  const guardar = async () => {
    setSaving(true)
    try {
      const entradas = Object.entries(form).filter(([clave, v]) => !SECRETOS.includes(clave) || v)
      await Promise.all(entradas.map(([clave, valor]) => saveSetting('correo', clave, clave === 'activo' ? !!valor : valor)))
      toastExito('Configuración de correo guardada')
      await cargar()
    } catch (e) {
      alertError(e.message)
    }
    setSaving(false)
  }

  const probar = async () => {
    setProbando(true)
    try {
      await probarCorreo(para)
      toastExito(`Correo de prueba enviado a ${para}`)
    } catch (e) {
      alertError(e.message)
    }
    setProbando(false)
  }

  const placeholderSecreto = (clave, texto) => (secretos[clave]?.configurado
    ? `Configurada (termina en ${secretos[clave].ultimos}) — dejar vacío para no cambiarla`
    : texto)

  if (loading) return <div className="loading-box"><span className="loader"></span>Cargando...</div>

  return (
    <div className="modal-form" style={{ maxWidth: 560 }}>
      <div className="modal-field">
        <label htmlFor="correo-metodo">Método de envío</label>
        <select id="correo-metodo" name="metodo" value={form.metodo} onChange={handleChange}>
          <option value="">Elige cómo se envían los correos</option>
          {Object.entries(METODOS).map(([k, m]) => <option key={k} value={k}>{m.label}</option>)}
        </select>
        {form.metodo && <p className="modal-hint">{METODOS[form.metodo].ayuda}</p>}
      </div>

      {form.metodo === 'smtp' && (
        <>
          <div className="modal-row">
            <div className="modal-field">
              <label htmlFor="correo-host">Servidor SMTP</label>
              <input id="correo-host" name="smtp_host" value={form.smtp_host} onChange={handleChange} placeholder="email-smtp.us-east-1.amazonaws.com" />
            </div>
            <div className="modal-field">
              <label htmlFor="correo-puerto">Puerto</label>
              <input id="correo-puerto" name="smtp_puerto" type="number" value={form.smtp_puerto} onChange={handleChange} placeholder="587" />
            </div>
          </div>
          <p className="modal-hint">587 usa STARTTLS; 465 usa TLS directo.</p>
          <div className="modal-row">
            <div className="modal-field">
              <label htmlFor="correo-usuario">Usuario SMTP</label>
              <input id="correo-usuario" name="smtp_usuario" value={form.smtp_usuario} onChange={handleChange} autoComplete="off" />
            </div>
            <div className="modal-field">
              <label htmlFor="correo-password">Contraseña SMTP</label>
              <input id="correo-password" name="smtp_password" type="password" value={form.smtp_password} onChange={handleChange} autoComplete="new-password"
                placeholder={placeholderSecreto('smtp_password', 'Contraseña SMTP')} />
            </div>
          </div>
        </>
      )}

      {(form.metodo === 'ses_claves' || form.metodo === 'ses_rol') && (
        <div className="modal-row">
          <div className="modal-field">
            <label htmlFor="correo-region">Región de Amazon SES</label>
            <input id="correo-region" name="aws_region" value={form.aws_region} onChange={handleChange} placeholder="us-east-1" />
          </div>
          <div className="modal-field">
            <label htmlFor="correo-cset">Configuration set (opcional)</label>
            <input id="correo-cset" name="aws_configuration_set" value={form.aws_configuration_set} onChange={handleChange} placeholder="Para rebotes y quejas" />
          </div>
        </div>
      )}

      {form.metodo === 'ses_claves' && (
        <div className="modal-row">
          <div className="modal-field">
            <label htmlFor="correo-akid">Access Key ID</label>
            <input id="correo-akid" name="aws_access_key_id" value={form.aws_access_key_id} onChange={handleChange} autoComplete="off" placeholder="AKIA..." />
          </div>
          <div className="modal-field">
            <label htmlFor="correo-secret">Secret Access Key</label>
            <input id="correo-secret" name="aws_secret_access_key" type="password" value={form.aws_secret_access_key} onChange={handleChange} autoComplete="new-password"
              placeholder={placeholderSecreto('aws_secret_access_key', 'Secret Access Key')} />
          </div>
        </div>
      )}

      <div className="modal-row">
        <div className="modal-field">
          <label htmlFor="correo-remitente">Correo remitente</label>
          <input id="correo-remitente" name="remitente" type="email" value={form.remitente} onChange={handleChange} placeholder="notificaciones@pascualbravo.edu.co" />
        </div>
        <div className="modal-field">
          <label htmlFor="correo-nombre">Nombre del remitente</label>
          <input id="correo-nombre" name="remitente_nombre" value={form.remitente_nombre} onChange={handleChange} placeholder="Bravo Hub" />
        </div>
      </div>
      <p className="modal-hint">El remitente (o su dominio) debe estar verificado en el servicio de correo.</p>
      <div className="modal-field">
        <label htmlFor="correo-reply">Responder a (opcional)</label>
        <input id="correo-reply" name="responder_a" type="email" value={form.responder_a} onChange={handleChange} placeholder="soporte@pascualbravo.edu.co" />
      </div>
      <div className="modal-field">
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
          <input type="checkbox" checked={!!form.activo} onChange={e => setForm({ ...form, activo: e.target.checked })} />
          Envío de correos activado
        </label>
        <p className="modal-hint">Apagado, el sitio no envía ningún correo automático. El correo de prueba funciona igual para comprobar la configuración antes de activarlo.</p>
      </div>
      <div className="modal-actions" style={{ justifyContent: 'flex-start', paddingLeft: 0 }}>
        <button className="btn-primary" onClick={guardar} disabled={saving}>{saving ? 'Guardando...' : 'Guardar cambios'}</button>
      </div>

      <div className="modal-field" style={{ marginTop: 16 }}>
        <label htmlFor="correo-prueba">Enviar correo de prueba a</label>
        <input id="correo-prueba" type="email" value={para} onChange={e => setPara(e.target.value)} placeholder="tu.correo@pascualbravo.edu.co" />
        <p className="modal-hint">Usa lo guardado: guarda los cambios antes de probar.</p>
      </div>
      <div className="modal-actions" style={{ justifyContent: 'flex-start', paddingLeft: 0 }}>
        <button className="btn-secondary" onClick={probar} disabled={probando || !para.trim()}>
          <Send size={15} /> {probando ? 'Enviando...' : 'Enviar prueba'}
        </button>
      </div>
    </div>
  )
}
