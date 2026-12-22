import { useEffect, useState } from 'react';
import './LandingPage.css';

export default function LandingPage({ onAuthenticated }) {
    const [authView, setAuthView] = useState(null);
    const [submitted, setSubmitted] = useState(false);
    const [authError, setAuthError] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [doctorDirectory, setDoctorDirectory] = useState({ specialties: [], doctors: [] });
    const [selectedSpecialty, setSelectedSpecialty] = useState('');
    const [directoryLoading, setDirectoryLoading] = useState(true);
    const [directoryError, setDirectoryError] = useState('');

    useEffect(() => {
        let cancelled = false;
        fetch('/api/public/doctors')
            .then(async (response) => {
                if (!response.ok) throw new Error(`No se pudo cargar el directorio médico (HTTP ${response.status}).`);
                return response.json();
            })
            .then((result) => {
                if (cancelled) return;
                setDoctorDirectory(result);
                setDirectoryError('');
            })
            .catch((requestError) => {
                if (!cancelled) setDirectoryError(requestError.message);
            })
            .finally(() => {
                if (!cancelled) setDirectoryLoading(false);
            });
        return () => { cancelled = true; };
    }, []);

    const filteredDoctors = doctorDirectory.doctors.filter((doctor) =>
        !selectedSpecialty || doctor.especialidad.localeCompare(selectedSpecialty, undefined, { sensitivity: 'accent' }) === 0);

    const openAuth = (view) => {
        setSubmitted(false);
        setAuthError('');
        setAuthView(view);
    };

    const handleSubmit = async (event) => {
        event.preventDefault();
        setAuthError('');
        setIsSubmitting(true);
        try {
            const formData = new FormData(event.currentTarget);
            const isRegistering = authView === 'register';
            const response = await fetch(isRegistering ? '/api/auth/register' : '/api/auth/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    ...(isRegistering && { name: formData.get('name'), rol: formData.get('rol') }),
                    email: formData.get('email'),
                    password: formData.get('password')
                })
            });

            if (response.ok) {
                if (isRegistering) setSubmitted(true);
                else onAuthenticated(await response.json());
                return;
            }
            const result = await response.json().catch(() => null);
            setAuthError(result?.message ?? `No fue posible ${isRegistering ? 'crear la cuenta' : 'iniciar sesión'} (HTTP ${response.status}).`);
        } catch {
            setAuthError('No se pudo conectar con el servidor. Verifica que la API esté ejecutándose.');
        } finally {
            setIsSubmitting(false);
        }
    };

    return <div className="landing-page">
        <header className="site-header">
            <a className="brand" href="#inicio" aria-label="CitaMédica inicio"><span className="brand-mark"><HeartIcon /></span><span>Cita<span>Médica</span></span></a>
            <nav className="main-nav" aria-label="Navegación principal"><a href="#beneficios">Beneficios</a><a href="#como-funciona">Cómo funciona</a><a href="#especialidades">Especialidades</a></nav>
            <div className="header-actions"><button className="login-link" onClick={() => openAuth('login')}>Iniciar sesión</button><button className="button button-small" onClick={() => openAuth('register')}>Crear cuenta <ArrowIcon /></button></div>
        </header>
        <main>
            <section className="hero" id="inicio">
                <div className="hero-copy"><div className="eyebrow"><span className="eyebrow-dot" /> Tu salud, en buenas manos</div><h1>Tu bienestar<br /><em>empieza hoy.</em></h1>
                    <p className="hero-description">Conecta con profesionales de confianza y agenda tu cita médica de forma simple, rápida y segura.</p>
                    <div className="hero-actions"><button className="button button-primary" onClick={() => openAuth('register')}>Agenda tu primera cita <ArrowIcon /></button><a className="play-link" href="#como-funciona"><span className="play-icon">▶</span> Descubre cómo funciona</a></div>
                    <div className="trust-row"><div className="avatar-stack"><span>LM</span><span>CR</span><span>AG</span><span>+</span></div><div><strong>+2,500 personas</strong><small>ya cuidan su salud con nosotros</small></div></div>
                </div>
                <div className="hero-visual" aria-label="Profesional de salud atendiendo a una paciente"><div className="soft-orb orb-one" /><div className="soft-orb orb-two" />
                    <div className="hero-card card-rating"><span className="rating-icon">★</span><div><strong>4.9/5</strong><small>Opiniones verificadas</small></div></div>
                    <div className="hero-card card-appointment"><span className="calendar-icon">▣</span><div><small>Próxima cita</small><strong>Hoy, 10:30 AM</strong></div><span className="online-dot" /></div>
                    <div className="doctor-illustration"><div className="doctor-head" /><div className="doctor-body"><span className="stethoscope">⌁</span></div><div className="doctor-arm" /></div>
                    <div className="visual-caption"><span className="verified-check">✓</span><div><strong>Atención que se siente</strong><small>Humana, cercana y profesional</small></div></div>
                </div>
            </section>
            <section className="metrics" aria-label="Datos de CitaMédica"><div><strong>+120</strong><span>especialistas disponibles</span></div><div><strong>24/7</strong><span>agenda cuando quieras</span></div><div><strong>100%</strong><span>confidencial y seguro</span></div><div><strong>4.9</strong><span>calificación promedio <span className="stars">★★★★★</span></span></div></section>
            <section className="benefits-section" id="beneficios"><div className="section-heading"><div><div className="eyebrow">TODO EN UN SOLO LUGAR</div><h2>Una forma más <em>humana</em><br />de cuidar de ti.</h2></div><p>Diseñamos CitaMédica para que encontrar atención de calidad sea una experiencia tranquila, clara y pensada para ti.</p></div>
                <div className="benefit-grid"><Feature icon="⌕" title="Encuentra tu especialista" text="Elige entre profesionales verificados según su especialidad, ubicación y disponibilidad." /><Feature icon="◷" title="Agenda sin complicaciones" text="Reserva tu cita en pocos pasos y recibe recordatorios para que no se te olvide." /><Feature icon="♡" title="Tu información, protegida" text="Tus datos de salud están seguros con nosotros, siempre." /></div>
            </section>
            <section className="steps-section" id="como-funciona"><div className="steps-intro"><div className="eyebrow">ASÍ DE SIMPLE</div><h2>Tu salud no<br />puede esperar.</h2><p>En tres pasos estás más cerca de sentirte mejor.</p><button className="text-button" onClick={() => openAuth('register')}>Comenzar ahora <ArrowIcon /></button></div>
                <div className="steps-list"><Step number="01" title="Crea tu cuenta" text="Regístrate en menos de un minuto." /><Step number="02" title="Elige a tu especialista" text="Encuentra la atención que necesitas." /><Step number="03" title="Agenda tu cita" text="Selecciona el día y la hora ideal para ti." /></div>
            </section>
            <section className="specialties" id="especialidades" aria-labelledby="specialties-title">
                <div className="specialty-heading"><div className="eyebrow">ENCUENTRA ATENCIÓN CERCA DE TI</div><h2 id="specialties-title">Nuestros <em>especialistas.</em></h2><p>Selecciona una especialidad para conocer a los médicos y sus consultorios.</p></div>
                <label className="specialty-select-label" htmlFor="specialty-select">Especialidad
                    <select id="specialty-select" value={selectedSpecialty} onChange={(event) => setSelectedSpecialty(event.target.value)} disabled={directoryLoading || doctorDirectory.specialties.length === 0}>
                        <option value="">Todas las especialidades</option>{doctorDirectory.specialties.map((specialty) => <option key={specialty} value={specialty}>{formatSpecialty(specialty)}</option>)}
                    </select>
                </label>
                <div className="doctor-directory" aria-live="polite">
                    {directoryLoading && <p className="directory-status">Cargando especialistas...</p>}
                    {directoryError && <p className="directory-error" role="alert">{directoryError}</p>}
                    {!directoryLoading && !directoryError && filteredDoctors.length === 0 && <p className="directory-status">Aún no hay médicos registrados para esta especialidad.</p>}
                    {!directoryLoading && !directoryError && filteredDoctors.map((doctor, index) => <article className="doctor-card" key={`${doctor.referencia}-${index}`}>
                        <div className="doctor-card-top"><span className="doctor-card-avatar" aria-hidden="true">{doctorInitials(doctor.nombre)}</span><span className="doctor-card-specialty">{formatSpecialty(doctor.especialidad)}</span></div>
                        <h3>{doctor.nombre}</h3>
                        <p className="doctor-reference">Referencia profesional: <strong>{doctor.referencia}</strong></p>
                        {(doctor.ciudad || doctor.estado) && <p className="doctor-location">{[doctor.ciudad, doctor.estado].filter(Boolean).join(', ')}</p>}
                        <div className="doctor-offices"><h4>Consultorio</h4>
                            {doctor.consultorios.length > 0 ? doctor.consultorios.map((office, officeIndex) => <div className="doctor-office" key={`${office.name}-${officeIndex}`}><strong>{office.name}</strong><span>{office.ubicacion}</span></div>) : <span className="doctor-no-office">Consultorio no registrado</span>}
                        </div>
                        <button className="doctor-card-cta" type="button" onClick={() => openAuth('register')}>Solicitar una cita <ArrowIcon /></button>
                    </article>)}
                </div>
            </section>
        </main>
        <footer><a className="brand" href="#inicio"><span className="brand-mark"><HeartIcon /></span><span>Cita<span>Médica</span></span></a><span>Tu bienestar, nuestra prioridad.</span><span>© 2026 CitaMédica</span></footer>
        {authView && <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && setAuthView(null)}>
            <div className="auth-modal" role="dialog" aria-modal="true" aria-labelledby="auth-title"><button className="modal-close" aria-label="Cerrar" onClick={() => setAuthView(null)}>×</button>
                <div className="auth-icon"><HeartIcon /></div><div className="eyebrow">CITAMÉDICA</div><h2 id="auth-title">{authView === 'login' ? 'Qué bueno verte.' : 'Empieza a cuidarte.'}</h2>
                <p>{authView === 'login' ? 'Ingresa a tu cuenta para continuar.' : 'Crea tu cuenta y da el primer paso.'}</p>
                {submitted ? <div className="success-message"><span>✓</span><strong>¡Cuenta creada!</strong><small>Tu usuario fue registrado correctamente.</small><button className="button button-primary" onClick={() => setAuthView(null)}>Continuar</button></div>
                    : <form onSubmit={handleSubmit}>{authView === 'register' && <>
                        <label>Nombre completo<input name="name" required type="text" maxLength="200" placeholder="Tu nombre" /></label>
                        <label>Tipo de cuenta<select name="rol" defaultValue="paciente"><option value="paciente">Paciente</option><option value="medico">Médico</option><option value="secretaria">Secretaría</option></select></label>
                    </>}
                        <label>Correo electrónico<input name="email" required type="email" maxLength="100" placeholder="tu@email.com" /></label>
                        <label>Contraseña<input name="password" required minLength="6" maxLength="128" type="password" placeholder="De 6 a 128 caracteres" /></label>
                        {authError && <p className="auth-error" role="alert">{authError}</p>}
                        {authView === 'login' && <a className="forgot-link" href="#recuperar">¿Olvidaste tu contraseña?</a>}
                        <button className="button button-primary auth-submit" type="submit" disabled={isSubmitting}>{isSubmitting ? (authView === 'login' ? 'Ingresando...' : 'Registrando...') : authView === 'login' ? 'Iniciar sesión' : 'Crear mi cuenta'} {!isSubmitting && <ArrowIcon />}</button>
                        <div className="auth-switch">{authView === 'login' ? '¿Aún no tienes cuenta?' : '¿Ya tienes una cuenta?'} <button type="button" onClick={() => openAuth(authView === 'login' ? 'register' : 'login')}>{authView === 'login' ? 'Regístrate' : 'Inicia sesión'}</button></div>
                    </form>}
            </div>
        </div>}
    </div>;
}

function formatSpecialty(value) {
    const knownLabels = { PEDIATRIA: 'Pediatría', GINECOLOGIA: 'Ginecología' };
    const normalized = value?.trim().toLocaleUpperCase();
    return knownLabels[normalized] ?? value?.toLocaleLowerCase().replace(/\b\p{L}/gu, (letter) => letter.toLocaleUpperCase());
}

function doctorInitials(name) {
    return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0].toLocaleUpperCase()).join('');
}

function Feature({ icon, title, text }) { return <article className="feature-card"><span className="feature-icon">{icon}</span><h3>{title}</h3><p>{text}</p><a href="#como-funciona">Saber más <ArrowIcon /></a></article>; }
function Step({ number, title, text }) { return <div className="step"><span className="step-number">{number}</span><div><h3>{title}</h3><p>{text}</p></div></div>; }
function ArrowIcon() { return <span aria-hidden="true">↗</span>; }
function HeartIcon() { return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 4.7a5.4 5.4 0 0 0-7.6 0L12 5.9l-1.2-1.2a5.4 5.4 0 0 0-7.6 7.6L12 21l8.8-8.7a5.4 5.4 0 0 0 0-7.6Z" /></svg>; }
