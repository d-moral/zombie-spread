import test from 'node:test'
import assert from 'node:assert/strict'
import {
    calcularPoderAtaque,
    calcularPoderDefensa,
    debeAplicarContraofensiva,
    recalcularEstadoCiudad,
    resolverAtaque,
} from '../src/services/motor.js'

function baseCiudad(overrides = {}) {
    return {
        id: 1,
        nombre: 'Ciudad Test',
        estado: 'en_juego',
        zombies_disponibles: 50,
        ...overrides,
    }
}

function baseHorda(overrides = {}) {
    return {
        id: 1,
        sector_origen_id: 1,
        nombre: 'Horda Test',
        nivel_infeccion: 3,
        cantidad_zombies: 50,
        estado: 'activa',
        ...overrides,
    }
}

function baseSectores(overrides = {}) {
    const infectado = {
        id: 1,
        ciudad_id: 1,
        nombre: 'Laboratorio',
        tipo: 'sanitario',
        nivel_resistencia: 1,
        estado: 'infectado',
        poblacion: 0,
        zombies_asignados: 20,
    }

    const objetivo = {
        id: 2,
        ciudad_id: 1,
        nombre: 'Hospital',
        tipo: 'sanitario',
        nivel_resistencia: 3,
        estado: 'libre',
        poblacion: 100,
        zombies_asignados: 0,
    }

    return {
        infectado: { ...infectado, ...(overrides.infectado ?? {}) },
        objetivo: { ...objetivo, ...(overrides.objetivo ?? {}) },
    }
}

function resolverCon(overrides = {}) {
    const ciudad = baseCiudad(overrides.ciudad)
    const horda = baseHorda(overrides.horda)
    const { infectado, objetivo } = baseSectores(overrides.sectores)
    const sectores = overrides.todosLosSectores ?? [infectado, objetivo]
    const hordas = overrides.hordas ?? [horda]

    return resolverAtaque({
        ciudad,
        horda,
        sectorObjetivo: objetivo,
        sectores,
        hordas,
        cantidadZombies: overrides.cantidadZombies ?? 10,
    })
}

test('calcula poder de ataque y defensa ponderando zombies enviados y población', () => {
    const horda = baseHorda({ nivel_infeccion: 5 })
    const { objetivo } = baseSectores({ objetivo: { nivel_resistencia: 2, poblacion: 100 } })

    assert.equal(calcularPoderAtaque(horda, 10), 50)
    assert.equal(calcularPoderDefensa(objetivo), 20)
})

test('resolverAtaque marca victoria cuando el poder de ataque empata la defensa', () => {
    const resultado = resolverCon({
        horda: { nivel_infeccion: 3 },
        sectores: { objetivo: { nivel_resistencia: 3, poblacion: 100 } },
        cantidadZombies: 10,
    })

    assert.equal(resultado.ok, true)
    assert.equal(resultado.resultado, 'victoria')
    assert.equal(resultado.poderAtaque, 30)
    assert.equal(resultado.poderDefensa, 30)
    assert.equal(resultado.sectorActualizado.estado, 'infectado')
    assert.equal(resultado.nuevaHorda.nivel_infeccion, 3)
    assert.equal(resultado.ataque.resultado, 'victoria')
})

test('resolverAtaque descuenta solo los zombies enviados cuando pierde parcialmente', () => {
    const resultado = resolverCon({
        horda: { nivel_infeccion: 1, cantidad_zombies: 50 },
        sectores: { objetivo: { nivel_resistencia: 3 } },
        cantidadZombies: 12,
    })

    assert.equal(resultado.ok, true)
    assert.equal(resultado.resultado, 'derrota')
    assert.equal(resultado.hordaActualizada.estado, 'activa')
    assert.equal(resultado.hordaActualizada.cantidad_zombies, 38)
    assert.equal(resultado.sectorActualizado.nivel_resistencia, 4)
    assert.equal(resultado.ataque.bajas_zombies, 12)
    assert.equal(resultado.ataque.notas, 'La avanzada fue erradicada.')
})

test('resolverAtaque erradica la horda si pierde enviando todos sus zombies', () => {
    const resultado = resolverCon({
        horda: { nivel_infeccion: 1, cantidad_zombies: 12 },
        sectores: { objetivo: { nivel_resistencia: 3 } },
        cantidadZombies: 12,
    })

    assert.equal(resultado.ok, true)
    assert.equal(resultado.resultado, 'derrota')
    assert.equal(resultado.hordaActualizada.estado, 'erradicada')
    assert.equal(resultado.hordaActualizada.cantidad_zombies, 0)
})

test('resolverAtaque no permite conquistar una población grande con un solo zombie', () => {
    const resultado = resolverCon({
        horda: { nivel_infeccion: 5 },
        sectores: { objetivo: { nivel_resistencia: 2, poblacion: 120 } },
        cantidadZombies: 1,
    })

    assert.equal(resultado.ok, true)
    assert.equal(resultado.resultado, 'derrota')
    assert.equal(resultado.hordaActualizada.estado, 'activa')
    assert.equal(resultado.hordaActualizada.cantidad_zombies, 49)
    assert.equal(resultado.poderAtaque, 5)
    assert.ok(resultado.poderDefensa > resultado.poderAtaque)
})

test('resolverAtaque rechaza hordas erradicadas', () => {
    const resultado = resolverCon({ horda: { estado: 'erradicada' } })

    assert.equal(resultado.ok, false)
    assert.equal(resultado.status, 409)
})

test('resolverAtaque rechaza sector de tipo no infectado', () => {
    const resultado = resolverCon({
        sectores: { objetivo: { tipo: 'militar' } },
    })

    assert.equal(resultado.ok, false)
    assert.equal(resultado.status, 409)
})

test('resolverAtaque rechaza cantidades no enteras', () => {
    const resultado = resolverCon({ cantidadZombies: 10.5 })

    assert.equal(resultado.ok, false)
    assert.equal(resultado.status, 400)
})

test('debeAplicarContraofensiva solo dispara con más del 80%', () => {
    assert.equal(debeAplicarContraofensiva(80, 100), false)
    assert.equal(debeAplicarContraofensiva(81, 100), true)
})

test('resolverAtaque aplica contraofensiva y vuelve libre el sector si queda sin defensa', () => {
    const horda = baseHorda({ cantidad_zombies: 120, nivel_infeccion: 5 })
    const { infectado, objetivo } = baseSectores({
        infectado: { zombies_asignados: 3 },
        objetivo: { nivel_resistencia: 2, zombies_asignados: 30 },
    })
    const otroInfectado = {
        ...infectado,
        id: 3,
        nombre: 'Clínica',
        zombies_asignados: 20,
    }
    const libreRestante = {
        ...objetivo,
        id: 4,
        nombre: 'Escuela',
        estado: 'libre',
        poblacion: 40,
    }

    const resultado = resolverAtaque({
        ciudad: baseCiudad({ zombies_disponibles: 0 }),
        horda,
        sectorObjetivo: objetivo,
        sectores: [infectado, otroInfectado, objetivo, libreRestante],
        hordas: [horda],
        cantidadZombies: 100,
    })

    assert.equal(resultado.ok, true)
    assert.equal(resultado.contraofensiva.hubo, true)
    assert.equal(resultado.contraofensiva.sector_id, infectado.id)
    assert.equal(resultado.contraofensiva.bajas_zombies, 3)
    assert.equal(resultado.contraofensiva.zombies_asignados, 0)
    assert.equal(resultado.contraofensiva.sector_estado, 'libre')
    assert.equal(resultado.contraofensiva.sector_recuperado, true)
})

test('resolverAtaque no usa el sector recién conquistado como objetivo de contraofensiva', () => {
    const horda = baseHorda({ cantidad_zombies: 120, nivel_infeccion: 5 })
    const { infectado, objetivo } = baseSectores({
        infectado: { zombies_asignados: 30 },
        objetivo: { nivel_resistencia: 2, zombies_asignados: 0 },
    })
    const libreRestante = {
        ...objetivo,
        id: 4,
        nombre: 'Escuela',
        estado: 'libre',
        poblacion: 40,
    }

    const resultado = resolverAtaque({
        ciudad: baseCiudad({ zombies_disponibles: 0 }),
        horda,
        sectorObjetivo: objetivo,
        sectores: [infectado, objetivo, libreRestante],
        hordas: [horda],
        cantidadZombies: 100,
    })

    assert.equal(resultado.ok, true)
    assert.equal(resultado.contraofensiva.hubo, true)
    assert.equal(resultado.contraofensiva.sector_id, infectado.id)
    assert.equal(resultado.contraofensiva.sector_estado, 'infectado')
    assert.equal(resultado.contraofensiva.sector_recuperado, false)
})

test('resolverAtaque marca ciudad contenida si la contraofensiva recupera el último infectado y no quedan hordas', () => {
    const resultado = resolverCon({
        ciudad: { zombies_disponibles: 0 },
        horda: { nivel_infeccion: 1, cantidad_zombies: 100 },
        sectores: {
            infectado: { zombies_asignados: 3 },
            objetivo: { nivel_resistencia: 100, poblacion: 100 },
        },
        cantidadZombies: 100,
    })

    assert.equal(resultado.ok, true)
    assert.equal(resultado.resultado, 'derrota')
    assert.equal(resultado.hordaActualizada.estado, 'erradicada')
    assert.equal(resultado.contraofensiva.sector_recuperado, true)
    assert.equal(resultado.ciudadActualizada.estado, 'contenida')
})

test('resolverAtaque recalcula ciudad conquistada al infectar el último sector libre', () => {
    const resultado = resolverCon({
        horda: { nivel_infeccion: 5 },
        sectores: { objetivo: { nivel_resistencia: 2 } },
    })

    assert.equal(resultado.ok, true)
    assert.equal(resultado.ciudadActualizada.estado, 'conquistada')
})

test('recalcularEstadoCiudad devuelve contenida sin hordas activas ni sectores infectados', () => {
    const estado = recalcularEstadoCiudad({
        sectores: [
            { estado: 'libre' },
            { estado: 'libre' },
        ],
        hordas: [
            { estado: 'erradicada' },
        ],
    })

    assert.equal(estado, 'contenida')
})
