import { CLAVE_SESION } from '@/features/acceso/lib/claves'

/**
 * Rol elegido en el selector de la portada ("Necesito un servicio" / "Quiero dar servicio").
 * Se recuerda solo en esta pestaña (sessionStorage) y por defecto es cliente.
 * No empieza con `fixer-`: no es dato de la cuenta y no se borra al cerrar sesión.
 */
export const CLAVE_ROL = 'fx-rol'

/**
 * Corre en línea antes de pintar la portada. Marca en `.landing` el rol (`data-rol`) y el grupo
 * de botones de entrada (`data-acceso`) que tocan, para que el CSS muestre desde el primer cuadro
 * lo mismo que React mostrará al hidratar. Así no hay parpadeo cuando la persona eligió
 * "Quiero dar servicio" o ya tiene sesión abierta. Repite, en pequeño, lo que hacen `leerRol()` y
 * `useSesion()`; si cambian esas reglas, cambia esto también.
 */
export const SCRIPT_ESTADO_INICIAL = `(function(){try{
var d=document.currentScript&&document.currentScript.parentElement;if(!d)return;
var r='cliente';try{if(sessionStorage.getItem(${JSON.stringify(CLAVE_ROL)})==='oficio')r='oficio'}catch(e){}
var a=r;try{var s=JSON.parse(localStorage.getItem(${JSON.stringify(CLAVE_SESION)})||'null');
if(s&&typeof s.id==='string'&&s.id&&typeof s.expiraEn==='string'&&Date.parse(s.expiraEn)>Date.now()&&/^(cliente|equipo|proveedor|postulante)$/.test(s.tipo))a='sesion-'+s.tipo}catch(e){}
d.setAttribute('data-rol',r);d.setAttribute('data-acceso',a);
}catch(e){}})();`
