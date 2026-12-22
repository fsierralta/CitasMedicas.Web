import { useEffect, useRef, useState } from 'react';
import { profileFields } from '../Components/dashboardConfig.js';
import '../../App.css';

export default function PerfilPage({ user, onLogout }) {
    const [profile, setProfile] = useState({});
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState('');
    const [photoPreview, setPhotoPreview] = useState('');
    const [photoFile, setPhotoFile] = useState(null);
    const [uploadingPhoto, setUploadingPhoto] = useState(false);
    const [photoMessage, setPhotoMessage] = useState('');
    const previewObjectUrl = useRef(null);

    useEffect(() => {
        let cancelled = false;
        fetch('/api/doctor/profile')
            .then(async (response) => {
                if (response.status === 401) {
                    onLogout();
                    throw new Error('La sesión expiró. Inicia sesión de nuevo.');
                }
                if (!response.ok) throw new Error(`No se pudo cargar el perfil (HTTP ${response.status}).`);
                return response.json();
            })
            .then((result) => {
                if (cancelled) return;
                setProfile(result ?? {});
                setPhotoPreview(result?.fotoPerfil ?? '');
            })
            .catch((requestError) => {
                if (!cancelled) setError(requestError.message);
            })
            .finally(() => {
                if (!cancelled) setLoading(false);
            });
        return () => {
            cancelled = true;
            if (previewObjectUrl.current) URL.revokeObjectURL(previewObjectUrl.current);
        };
    }, [onLogout]);

    const saveProfile = async (event) => {
        event.preventDefault();
        setSaving(true);
        setError('');
        setMessage('');
        try {
            const response = await fetch('/api/doctor/profile', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(profile)
            });
            const result = await response.json().catch(() => null);
            if (!response.ok) throw new Error(result?.message ?? `No se pudo guardar el perfil (HTTP ${response.status}).`);
            setProfile(result);
            setMessage('Perfil guardado correctamente.');
        } catch (saveError) {
            setError(saveError.message);
        } finally {
            setSaving(false);
        }
    };

    const handleProfilePhoto = (event) => {
        const file = event.target.files?.[0];
        if (!file) return;
        if (previewObjectUrl.current) URL.revokeObjectURL(previewObjectUrl.current);
        previewObjectUrl.current = URL.createObjectURL(file);
        setPhotoFile(file);
        setPhotoMessage('');
        setPhotoPreview(previewObjectUrl.current);
    };

    const uploadProfilePhoto = async () => {
        if (!photoFile) return;
        setUploadingPhoto(true);
        setError('');
        setPhotoMessage('');
        try {
            const formData = new FormData();
            formData.append('file', photoFile);
            const response = await fetch('/api/doctor/profile/photo', { method: 'POST', body: formData });
            const result = await response.json().catch(() => null);
            if (!response.ok) throw new Error(result?.message ?? `No se pudo cargar la foto (HTTP ${response.status}).`);
            if (previewObjectUrl.current) URL.revokeObjectURL(previewObjectUrl.current);
            previewObjectUrl.current = null;
            setProfile((currentProfile) => ({ ...currentProfile, fotoPerfil: result.fotoPerfil }));
            setPhotoPreview(result.fotoPerfil);
            setPhotoFile(null);
            setPhotoMessage('Foto de perfil guardada correctamente.');
        } catch (uploadError) {
            setError(uploadError.message);
        } finally {
            setUploadingPhoto(false);
        }
    };

    return <section aria-labelledby="profile-title">
        <div className="profile-notice">Completa o actualiza tus datos profesionales cuando quieras. Este perfil no es obligatorio para usar el panel.</div>
        {loading && <p className="dashboard-status" role="status">Cargando perfil...</p>}
        {error && <p className="dashboard-error" role="alert">{error}</p>}
        {!loading && !error && <form className="profile-form" onSubmit={saveProfile}>
            <h2 id="profile-title" className="profile-page-title">Perfil profesional</h2>
            <div className="profile-photo-section">
                <div className="profile-photo-preview">{photoPreview ? <img src={photoPreview} alt="Foto de perfil" /> : <span>{user.name?.slice(0, 1)?.toUpperCase() ?? 'M'}</span>}</div>
                <div>
                    <label className="profile-photo-input">Seleccionar foto<input type="file" accept="image/jpeg,image/png,image/webp" onChange={handleProfilePhoto} /></label>
                    <small>JPG, PNG o WebP. Máximo 5 MB.</small>
                    {photoFile && <button type="button" className="profile-photo-upload" onClick={uploadProfilePhoto} disabled={uploadingPhoto}>{uploadingPhoto ? 'Subiendo...' : 'Cargar foto'}</button>}
                    {photoMessage && <p className="profile-success" role="status">{photoMessage}</p>}
                </div>
            </div>
            <div className="profile-fields">{profileFields.map(([key, label, type, required]) => <label key={key}>{label}<input type={type} required={Boolean(required)} value={profile[key] ?? ''} maxLength={key === 'bio' ? 500 : key === 'celular' ? 100 : 200} onChange={(event) => setProfile({ ...profile, [key]: event.target.value })} /></label>)}</div>
            {message && <p className="profile-success" role="status">{message}</p>}
            <button className="button button-primary" disabled={saving}>{saving ? 'Guardando...' : 'Guardar perfil'}</button>
        </form>}
    </section>;
}
