const API_BASE = '/api';

export async function fetchUser(id) {
  const response = await fetch(`${API_BASE}/users/${id}`, {
    method: 'GET'
  });

  return response.json();
}
