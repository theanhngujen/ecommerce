import { createApp } from 'vue'
import App from './App.vue'
import { router } from './app/router.ts'
import './assets/main.css'
import './assets/admin.css'

const app = createApp(App).use(router)
// Mount after the first navigation, so the guard has run and the right layout shows from the start.
router.isReady().then(() => app.mount('#app'))
