// Кіру нүктесі: негізгі ойынды қосымша модульдермен байланыстырады.
import { boot } from './game.js';
import * as tech from './tech.js';
import * as farm from './farm.js';
import * as life from './life.js';
boot({ ...tech, ...farm, ...life });
