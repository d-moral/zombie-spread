const API_BASE = window.ZOMBIESPREAD_API_BASE ?? "http://localhost:3000/api";

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: { "Content-Type": "application/json", ...(options.headers ?? {}) },
    ...options,
  });

  const text = await response.text();
  const data = text ? JSON.parse(text) : null;

  if (!response.ok) {
    throw new Error(data?.error ?? "Error de API");
  }

  return data;
}

export function getCiudades() {
  return request("/ciudades");
}

export function getEstadoCiudad(ciudadId) {
  return request(`/ciudades/${ciudadId}/estado`);
}

export function atacarCiudad(ciudadId, payload) {
  return request(`/ciudades/${ciudadId}/atacar`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function redistribuirZombies(ciudadId, payload) {
  return request(`/ciudades/${ciudadId}/redistribuir`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function listResource(endpoint) {
  return request(endpoint);
}

export function createResource(endpoint, payload) {
  return request(endpoint, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function updateResource(endpoint, id, payload) {
  return request(`${endpoint}/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export function deleteResource(endpoint, id) {
  return request(`${endpoint}/${id}`, {
    method: "DELETE",
  });
}