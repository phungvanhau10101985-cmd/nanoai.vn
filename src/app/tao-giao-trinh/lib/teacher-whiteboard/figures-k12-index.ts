import { K12_C1_FIGURES } from './figures-k12-c1'
import { K12_C2_FIGURES } from './figures-k12-c2'
import { K12_C3_MATH_PHYS_FIGURES } from './figures-k12-c3-math-phys'
import { K12_C3_CHEM_BIO_FIGURES } from './figures-k12-c3-chem-bio'
import { K12_EXTRA_C1_C2_FIGURES } from './figures-k12-extra-c1-c2'
import { K12_EXTRA_C3_FIGURES } from './figures-k12-extra-c3'
import type { K12FigureItem } from './figures-k12-kit'

export const K12_ALL_FIGURES: K12FigureItem[] = [
  ...K12_C1_FIGURES,
  ...K12_C2_FIGURES,
  ...K12_C3_MATH_PHYS_FIGURES,
  ...K12_C3_CHEM_BIO_FIGURES,
  ...K12_EXTRA_C1_C2_FIGURES,
  ...K12_EXTRA_C3_FIGURES,
]
