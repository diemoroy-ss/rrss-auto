import { describe, it, expect } from 'vitest';
import {
  DEFAULT_GASTRO_SUGGESTIONS,
  sanitizeGastroAttributes,
  addOrUpdateGastroAttribute,
  removeGastroAttribute,
  getBusinessGastroPresets,
} from './catalog-gastro';

describe('catalog-gastro — Atributos gastronómicos editables por el usuario', () => {
  it('sanitiza entradas, elimina vacíos y deduplica por etiqueta', () => {
    const cleaned = sanitizeGastroAttributes([
      { id: '', label: '  Sin Gluten  ', icon: '🌾' },
      { id: 'dup', label: 'sin gluten', icon: '❌' },
      { id: 'empty', label: '   ' },
      { id: 'prep', label: 'Tiempo prep', value: '15 min', icon: '⏱️' },
      null,
      'invalid',
    ]);

    expect(cleaned).toEqual([
      { id: 'sin_gluten', label: 'Sin Gluten', icon: '🌾' },
      { id: 'prep', label: 'Tiempo prep', value: '15 min', icon: '⏱️' },
    ]);
  });

  it('permite agregar nuevos atributos personalizados y editar su valor', () => {
    let attrs = addOrUpdateGastroAttribute([], {
      label: 'Porción',
      value: '350g',
      icon: '🥩',
    });
    expect(attrs).toHaveLength(1);
    expect(attrs[0]).toEqual({ id: 'porcion', label: 'Porción', value: '350g', icon: '🥩' });

    // Actualizar valor del mismo atributo
    attrs = addOrUpdateGastroAttribute(attrs, {
      id: 'porcion',
      label: 'Porción',
      value: '400g (para 2)',
      icon: '🥩',
    });
    expect(attrs).toHaveLength(1);
    expect(attrs[0].value).toBe('400g (para 2)');
  });

  it('permite eliminar cualquier atributo por id o etiqueta', () => {
    const initial = [
      { id: 'vegetariano', label: 'Vegetariano', icon: '🥗' },
      { id: 'picante', label: 'Picante', icon: '🌶️' },
    ];
    expect(removeGastroAttribute(initial, 'picante')).toEqual([
      { id: 'vegetariano', label: 'Vegetariano', icon: '🥗' },
    ]);
    expect(removeGastroAttribute(initial, 'Vegetariano')).toEqual([
      { id: 'picante', label: 'Picante', icon: '🌶️' },
    ]);
  });

  it('respeta presets personalizados del negocio (incluso si el usuario vació la lista)', () => {
    expect(getBusinessGastroPresets(undefined)).toEqual([...DEFAULT_GASTRO_SUGGESTIONS]);
    expect(getBusinessGastroPresets([])).toEqual([]);
    expect(
      getBusinessGastroPresets([{ id: 'sin_lactosa', label: 'Sin Lactosa', icon: '🥛' }])
    ).toEqual([{ id: 'sin_lactosa', label: 'Sin Lactosa', icon: '🥛' }]);
  });
});
