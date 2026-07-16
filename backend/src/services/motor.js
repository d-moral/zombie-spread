// Motor de reglas de negocio de ZombieSpread.
// No habla con Express ni con PostgreSQL: recibe datos, decide y devuelve cambios.

export function calcularBajas(cantidadZombies, victoria) {
    if (!victoria) return cantidadZombies

    return Math.max(1, Math.ceil(cantidadZombies * 0.25))
}

export function debeAplicarContraofensiva(cantidadZombies, totalZombies) {
    if (totalZombies <= 0) return false

    return cantidadZombies > totalZombies * 0.8
}

export function calcularPoderAtaque(horda, cantidadZombies) {
    return horda.nivel_infeccion * cantidadZombies
}

export function calcularPoderDefensa(sector) {
    const poblacionDefensora = Math.max(1, sector.poblacion)
    return sector.nivel_resistencia * Math.sqrt(poblacionDefensora)
}

export function resolverVictoria(poderAtaque, poderDefensa) {
    return poderAtaque >= poderDefensa
}

export function recalcularEstadoCiudad({ sectores, hordas }) {
    const todosInfectados = sectores.length > 0 && sectores.every((sector) => sector.estado === 'infectado')
    if (todosInfectados) return 'conquistada'

    const hayHordasActivas = hordas.some((horda) => horda.estado === 'activa')
    const haySectoresInfectados = sectores.some((sector) => sector.estado === 'infectado')

    if (!hayHordasActivas && !haySectoresInfectados) return 'contenida'

    return 'en_juego'
}

function puedeAtacarPorTipo(sectorObjetivo, sectoresInfectados) {
    return sectoresInfectados.some((sector) => sector.tipo === sectorObjetivo.tipo)
}

function buscarSectorMenosDefendido(sectores, sectorRecienAtacadoId = null) {
    const infectados = sectores.filter((sector) => sector.estado === 'infectado' && sector.id !== sectorRecienAtacadoId)
    if (infectados.length === 0) return null

    return infectados.reduce((menor, sector) => {
        if (sector.zombies_asignados < menor.zombies_asignados) return sector
        return menor
    }, infectados[0])
}

export function resolverAtaque({ ciudad, horda, sectorObjetivo, sectores, hordas, cantidadZombies }) {
    if (horda.estado !== 'activa') {
        return { ok: false, status: 409, error: 'La horda no está activa.' }
    }

    if (sectorObjetivo.estado === 'infectado') {
        return { ok: false, status: 409, error: 'El sector objetivo ya está infectado.' }
    }

    if (!Number.isInteger(cantidadZombies) || cantidadZombies <= 0) {
        return { ok: false, status: 400, error: 'La cantidad de zombies debe ser un entero mayor a 0.' }
    }

    if (cantidadZombies > horda.cantidad_zombies) {
        return { ok: false, status: 400, error: 'La horda no tiene tantos zombies disponibles.' }
    }

    const sectoresInfectados = sectores.filter((sector) => sector.estado === 'infectado')
    if (!puedeAtacarPorTipo(sectorObjetivo, sectoresInfectados)) {
        return {
            ok: false,
            status: 409,
            error: 'Solo se puede atacar un sector del mismo tipo que uno ya infectado.',
        }
    }

    const poderAtaque = calcularPoderAtaque(horda, cantidadZombies)
    const poderDefensa = calcularPoderDefensa(sectorObjetivo)
    const victoria = resolverVictoria(poderAtaque, poderDefensa)
    const bajasZombies = calcularBajas(cantidadZombies, victoria)
    const zombiesRestantesAtaque = Math.max(0, cantidadZombies - bajasZombies)
    const zombiesRestantesHorda = horda.cantidad_zombies - cantidadZombies + zombiesRestantesAtaque
    const nivelResistenciaAlMomento = sectorObjetivo.nivel_resistencia
    const totalZombies = ciudad.zombies_disponibles + hordas.reduce((total, item) => total + item.cantidad_zombies, 0)
    const disparaContraofensiva = debeAplicarContraofensiva(cantidadZombies, totalZombies)

    const resultado = {
        ok: true,
        resultado: victoria ? 'victoria' : 'derrota',
        bajasZombies,
        nivelResistenciaAlMomento,
        poderAtaque,
        poderDefensa,
        hordaActualizada: {
            id: horda.id,
            cantidad_zombies: zombiesRestantesHorda,
            estado: zombiesRestantesHorda > 0 ? 'activa' : 'erradicada',
        },
        sectorActualizado: victoria
            ? {
                id: sectorObjetivo.id,
                estado: 'infectado',
                poblacion: 0,
                nivel_resistencia: sectorObjetivo.nivel_resistencia,
            }
            : {
                id: sectorObjetivo.id,
                estado: sectorObjetivo.estado,
                poblacion: sectorObjetivo.poblacion,
                nivel_resistencia: sectorObjetivo.nivel_resistencia + 1,
            },
        nuevaHorda: victoria
            ? {
                sector_origen_id: sectorObjetivo.id,
                nombre: `Horda de ${sectorObjetivo.nombre}`,
                nivel_infeccion: nivelResistenciaAlMomento,
                cantidad_zombies: sectorObjetivo.poblacion,
                estado: 'activa',
            }
            : null,
        ataque: {
            horda_id: horda.id,
            sector_objetivo_id: sectorObjetivo.id,
            resultado: victoria ? 'victoria' : 'derrota',
            bajas_zombies: bajasZombies,
            nivel_resistencia_al_momento: nivelResistenciaAlMomento,
            es_contraofensiva: false,
            notas: victoria ? 'Sector conquistado por la horda.' : 'La avanzada fue erradicada.',
        },
        ciudadActualizada: {
            id: ciudad.id,
            zombies_disponibles: ciudad.zombies_disponibles,
            estado: 'en_juego',
        },
        contraofensiva: null,
    }

    const sectoresLuegoDelAtaque = sectores.map((sector) => {
        if (sector.id !== sectorObjetivo.id) return sector

        return {
            ...sector,
            ...resultado.sectorActualizado,
        }
    })

    const hordasLuegoDelAtaque = hordas
        .map((item) => {
            if (item.id !== horda.id) return item

            return {
                ...item,
                ...resultado.hordaActualizada,
            }
        })
        .concat(resultado.nuevaHorda ? [resultado.nuevaHorda] : [])

    if (disparaContraofensiva) {
        const objetivoContra = buscarSectorMenosDefendido(sectoresLuegoDelAtaque, sectorObjetivo.id)
        if (objetivoContra) {
            const fuerzaContraofensiva = Math.ceil(sectoresLuegoDelAtaque.filter((sector) => sector.estado === 'libre').length * 5)
            const bajasDefensa = Math.min(objetivoContra.zombies_asignados, fuerzaContraofensiva)
            const zombiesAsignados = objetivoContra.zombies_asignados - bajasDefensa
            const sectorRecuperado = fuerzaContraofensiva > 0 && zombiesAsignados === 0

            resultado.contraofensiva = {
                hubo: bajasDefensa > 0 || sectorRecuperado,
                sector_id: objetivoContra.id,
                sector_nombre: objetivoContra.nombre,
                bajas_zombies: bajasDefensa,
                zombies_asignados: zombiesAsignados,
                sector_estado: sectorRecuperado ? 'libre' : objetivoContra.estado,
                sector_recuperado: sectorRecuperado,
            }
        }
    }

    const sectoresParaEstado = sectoresLuegoDelAtaque.map((sector) => {
        if (resultado.contraofensiva && sector.id === resultado.contraofensiva.sector_id) {
            return {
                ...sector,
                estado: resultado.contraofensiva.sector_estado,
                zombies_asignados: resultado.contraofensiva.zombies_asignados,
            }
        }

        return sector
    })

    resultado.ciudadActualizada.estado = recalcularEstadoCiudad({
        sectores: sectoresParaEstado,
        hordas: hordasLuegoDelAtaque,
    })

    return resultado
}
