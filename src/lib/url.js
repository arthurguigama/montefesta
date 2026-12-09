// Endereço completo de uma página do app (funciona no GitHub Pages, Vercel e localhost)
export const urlDoApp = (caminho = '') => `${window.location.origin}${import.meta.env.BASE_URL}${caminho.replace(/^\//, '')}`
