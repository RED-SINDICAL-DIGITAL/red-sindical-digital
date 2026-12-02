(function(root){
'use strict';
const provinces=[
'Buenos Aires','Ciudad Autónoma de Buenos Aires','Catamarca','Chaco','Chubut','Córdoba','Corrientes','Entre Ríos','Formosa','Jujuy','La Pampa','La Rioja','Mendoza','Misiones','Neuquén','Río Negro','Salta','San Juan','San Luis','Santa Cruz','Santa Fe','Santiago del Estero','Tierra del Fuego','Tucumán'
];
const normal=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\s+/g,' ').trim();
const index=new Map(provinces.map(name=>[normal(name),name]));
for(const [alias,name] of Object.entries({
'caba':'Ciudad Autónoma de Buenos Aires','capital federal':'Ciudad Autónoma de Buenos Aires',
'ciudad de buenos aires':'Ciudad Autónoma de Buenos Aires','c.a.b.a.':'Ciudad Autónoma de Buenos Aires',
'provincia de buenos aires':'Buenos Aires','tierra del fuego, antartida e islas del atlantico sur':'Tierra del Fuego'
}))index.set(normal(alias),name);
function canonical(value){const v=normal(value);return index.get(v)||''}
function artistProvince(artist){
 if(!artist||typeof artist!=='object')return '';
 // Only explicit province fields; never infer province from city, channel, IP, or artist name.
 const fields=[artist.provincia,artist.province,artist.provincia_residencia,artist.provincia_origen,
 artist.ubicacion&&typeof artist.ubicacion==='object'?artist.ubicacion.provincia:null,
 artist.location&&typeof artist.location==='object'?artist.location.province:null];
 for(const value of fields){if(typeof value==='string'){const match=canonical(value);if(match)return match}}
 return '';
}
function matches(artist,province){const selected=canonical(province);return !selected||artistProvince(artist)===selected}
root.UADAVArtistRegions=Object.freeze({provinces:Object.freeze(provinces),canonical,artistProvince,matches});
})(globalThis);
