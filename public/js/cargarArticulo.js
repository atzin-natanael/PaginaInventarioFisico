
document.addEventListener('DOMContentLoaded', () => {

    // ELEMENTOS DEL FORMULARIO

    const inputCodigo = document.querySelector('#codigo')
    const inputCantidad = document.querySelector('#cantidad')
    const inputDescripcion = document.querySelector('#descripcion')
    const form = inputCodigo?.closest('form')
    const btnGuardar = document.querySelector('#btnGuardar')

    // ELEMENTOS DEL ESCÁNER

    const btnEscanear = document.querySelector('#btnEscanear')
    const modalEscaner = document.querySelector('#modalEscaner')
    const btnCerrarEscaner = document.querySelector('#btnCerrarEscaner')
    const btnCancelarEscaner = document.querySelector('#btnCancelarEscaner')
    const estadoEscaner = document.querySelector('#estadoEscaner')

    if (!form) return

    let enviando = false
    let lector = null
    let inicioCamara = null
    let cerrandoEscaner = false
    let idBusqueda = 0

    // ========================================
    // 1. NAVEGACIÓN CON ENTER
    // ========================================

    inputCodigo.addEventListener('keydown', (event) => {

        if (event.key === 'Enter') {

            event.preventDefault()

            inputCantidad.focus()
            inputCantidad.select()
        }
    })

    // ========================================
    // 2. EVITAR MÚLTIPLES ENVÍOS
    // ========================================

    form.addEventListener('submit', (e) => {

        if (enviando) {
            e.preventDefault()
            return
        }

        enviando = true

        btnGuardar.disabled = true
        btnGuardar.textContent = 'Guardando...'

        btnGuardar.classList.add(
            'opacity-50',
            'cursor-not-allowed'
        )
    })

    // ========================================
    // 3. BUSCAR ARTÍCULO
    // ========================================

    async function buscarArticulo(codigo) {

        codigo = codigo.trim()

        const busquedaActual = ++idBusqueda

        inputDescripcion.classList.remove(
            'text-red-500',
            'border-red-500',
            'bg-green-50'
        )

        if (!codigo) {
            inputDescripcion.value = ''
            return false
        }

        try {

            inputDescripcion.value = 'Buscando producto...'

            const url =
                `${window.API_URL}/apicornejo/codigobybarcode/${encodeURIComponent(codigo)}`

            const respuesta = await fetch(url)

            // Ignorar respuestas de búsquedas anteriores
            if (busquedaActual !== idBusqueda) return false

            if (respuesta.status === 404) {

                productoNoEncontrado()
                return false
            }

            if (!respuesta.ok) {

                throw new Error(
                    `Error HTTP: ${respuesta.status} ${respuesta.statusText}`
                )
            }

            const resultado = await respuesta.json()

            if (busquedaActual !== idBusqueda) return false

            if (
                Array.isArray(resultado) &&
                resultado.length > 0
            ) {

                const articulo = resultado[0]

                inputDescripcion.value = articulo.NOMBRE
                inputCodigo.value = articulo.CLAVE_PRINCIPAL
                inputDescripcion.classList.add(
                    'text-gray-700',
                    'bg-green-50'
                )

                return true

            } else {

                productoNoEncontrado()
                return false
            }

        } catch (error) {

            if (busquedaActual !== idBusqueda) return false

            console.error('Error:', error)

            inputDescripcion.value =
                '⚠️ Error de conexión con la base de datos'

            inputDescripcion.classList.add(
                'text-red-500',
                'border-red-500'
            )

            return false
        }
    }

    // ========================================
    // 4. PRODUCTO NO ENCONTRADO
    // ========================================

    function productoNoEncontrado() {

        inputDescripcion.value =
            '❌ PRODUCTO NO REGISTRADO'

        inputDescripcion.classList.add(
            'text-red-500',
            'border-red-500'
        )

        inputDescripcion.classList.remove(
            'text-gray-700',
            'bg-green-50'
        )
    }

    // ========================================
    // 5. CAPTURA MANUAL
    // ========================================

    inputCodigo.addEventListener('input', () => {

        // Invalidar una búsqueda anterior si cambia el código
        idBusqueda++

        inputDescripcion.value = ''

        inputDescripcion.classList.remove(
            'text-red-500',
            'border-red-500',
            'bg-green-50'
        )
    })

    inputCodigo.addEventListener('change', (e) => {

        buscarArticulo(e.target.value)
    })

    // ========================================
    // 6. ABRIR ESCÁNER
    // ========================================

    async function abrirEscaner() {

        if (lector || cerrandoEscaner) return

        if (!window.isSecureContext || !navigator.mediaDevices) {

            alert('Para utilizar la cámara necesitas acceder mediante HTTPS y un navegador compatible.')

            return
        }

        if (typeof Html5Qrcode === 'undefined') {

            alert('No se pudo cargar la librería del escáner.')

            return
        }

        btnEscanear.disabled = true

        modalEscaner.classList.remove('hidden')
        modalEscaner.classList.add('flex')

        estadoEscaner.textContent = 'Iniciando cámara...'

        try {

            lector = new Html5Qrcode('reader', {

                formatsToSupport: [

                    Html5QrcodeSupportedFormats.EAN_13,
                    Html5QrcodeSupportedFormats.EAN_8,
                    Html5QrcodeSupportedFormats.CODE_128,
                    Html5QrcodeSupportedFormats.CODE_39,
                    Html5QrcodeSupportedFormats.UPC_A,
                    Html5QrcodeSupportedFormats.UPC_E,
                    Html5QrcodeSupportedFormats.ITF,
                    Html5QrcodeSupportedFormats.CODABAR
                ],

                verbose: false
            })

            inicioCamara = lector.start(

                // Preferir la cámara trasera
                { facingMode: 'environment' },

                {
                    fps: 10,

                    qrbox: (width, height) => ({
                        width: Math.floor(width * 0.85),
                        height: Math.floor(height * 0.45)
                    })
                },

                // Código detectado correctamente
                (codigoDetectado) => {

                    cerrarEscaner(codigoDetectado)
                },

                // Ignorar cuadros sin códigos detectados
                () => {}
            )

            await inicioCamara

            if (!cerrandoEscaner) {

                estadoEscaner.textContent =
                    'Coloca el código de barras dentro del recuadro.'
            }

        } catch (error) {

            console.error('Error de cámara:', error)

            if (!cerrandoEscaner) {

                estadoEscaner.textContent =
                    'No se pudo abrir la cámara. Verifica los permisos.'

                lector = null
                inicioCamara = null
            }
        }
    }

    // ========================================
    // 7. CERRAR ESCÁNER
    // ========================================

    async function cerrarEscaner(codigoDetectado = null) {

        // Evita lecturas duplicadas
        if (cerrandoEscaner) return

        cerrandoEscaner = true

        estadoEscaner.textContent = 'Cerrando cámara...'

        try {

            // Esperar si la cámara todavía está iniciando
            if (inicioCamara) {
                await inicioCamara.catch(() => {})
            }

            if (lector) {

                if (lector.isScanning) {
                    await lector.stop()
                }

                lector.clear()
            }

        } catch (error) {

            console.error('Error al cerrar cámara:', error)

            estadoEscaner.textContent =
                'No se pudo cerrar la cámara. Intenta cancelar nuevamente.'

            cerrandoEscaner = false

            return
        }

        lector = null
        inicioCamara = null

        modalEscaner.classList.remove('flex')
        modalEscaner.classList.add('hidden')

        btnEscanear.disabled = false
        cerrandoEscaner = false

        // ========================================
        // 8. PROCESAR CÓDIGO ESCANEADO
        // ========================================

        if (codigoDetectado !== null) {

            const codigo = String(codigoDetectado).trim()

            inputCodigo.value = codigo

            const consulta = buscarArticulo(codigo)
            const busquedaEscaner = idBusqueda

            const encontrado = await consulta

            if (busquedaEscaner !== idBusqueda) return

            if (encontrado) {

                inputCantidad.focus()
                inputCantidad.select()

            } else {

                inputCodigo.focus()
                inputCodigo.select()
            }

        } else {

            btnEscanear.focus()
        }
    }

    // ========================================
    // 9. EVENTOS DEL ESCÁNER
    // ========================================

    btnEscanear.addEventListener('click', abrirEscaner)

    btnCerrarEscaner.addEventListener('click', () => {

        cerrarEscaner()
    })

    btnCancelarEscaner.addEventListener('click', () => {

        cerrarEscaner()
    })

    document.addEventListener('keydown', (event) => {

        if (
            event.key === 'Escape' &&
            !modalEscaner.classList.contains('hidden')
        ) {

            event.preventDefault()

            cerrarEscaner()
        }
    })
})
