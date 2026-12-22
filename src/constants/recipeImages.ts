import { ImageSourcePropType } from 'react-native';
import { recipeImages as WIKIMEDIA_RECIPE_IMAGES } from '../assets/recipeImages';

const RECIPE_IMAGES: Record<string, ImageSourcePropType> = {
  'ginisang-sardinas-egg': require('../../assets/images/dishes/ginisang-sardinas-egg.jpg'),
  'scrambled-egg-tomatoes': require('../../assets/images/dishes/scrambled-egg-tomatoes.jpg'),
  'tortang-talong': require('../../assets/images/dishes/tortang-talong.jpg'),
  'adobong-kangkong': require('../../assets/images/dishes/adobong-kangkong.jpg'),
  'corned-beef-guisado': require('../../assets/images/dishes/corned-beef-guisado.jpg'),
  'canned-tuna-sisig': require('../../assets/images/dishes/canned-tuna-sisig.jpg'),
  'ginisang-sayote': require('../../assets/images/dishes/ginisang-sayote.jpg'),
  'crispy-tofu-sisig': require('../../assets/images/dishes/crispy-tofu-sisig.jpg'),
  'classic-chicken-adobo': require('../../assets/images/dishes/classic-chicken-adobo.jpg'),
  'chicken-tinola': require('../../assets/images/dishes/chicken-tinola.jpg'),
  'pork-giniling-picadillo': require('../../assets/images/dishes/pork-giniling-picadillo.jpg'),
  'ginisang-munggo': require('../../assets/images/dishes/ginisang-munggo.jpg'),
  'pork-bistek-tagalog': require('../../assets/images/dishes/pork-bistek-tagalog.jpg'),
  'pork-sinigang': require('../../assets/images/dishes/pork-sinigang.jpg'),
  'nilagang-baboy': require('../../assets/images/dishes/nilagang-baboy.jpg'),
  'tokwa-baboy': require('../../assets/images/dishes/tokwa-baboy.jpg'),
  'chicken-afritada': require('../../assets/images/dishes/chicken-afritada.jpg'),
  'pork-menudo': require('../../assets/images/dishes/pork-menudo.jpg'),
  'adobong-sitaw': require('../../assets/images/dishes/adobong-sitaw.jpg'),
  'ginisang-repolyo': require('../../assets/images/dishes/ginisang-repolyo.jpg'),
  'pinakbet-tagalog': require('../../assets/images/dishes/pinakbet-tagalog.jpg'),
  'chicken-curry-filipino': require('../../assets/images/dishes/chicken-curry-filipino.jpg'),
  'bistek-bangus': require('../../assets/images/dishes/bistek-bangus.jpg'),
  'sinigang-bangus': require('../../assets/images/dishes/sinigang-bangus.jpg'),
  'sarciadong-isda': require('../../assets/images/dishes/sarciadong-isda.jpg'),
  'chicken-pastel': require('../../assets/images/dishes/chicken-pastel.jpg'),
  'sweet-sour-meatballs': require('../../assets/images/dishes/sweet-sour-meatballs.jpg'),
  'pork-humba': require('../../assets/images/dishes/pork-humba.jpg'),
  'adobong-pusit': require('../../assets/images/dishes/adobong-pusit.jpg'),
  'laing-bicol': require('../../assets/images/dishes/laing-bicol.jpg'),
  'pork-pochero': require('../../assets/images/dishes/pork-pochero.jpg'),
  'sinampalukang-manok': require('../../assets/images/dishes/sinampalukang-manok.jpg'),
  'tortang-giniling': require('../../assets/images/dishes/tortang-giniling.jpg'),
  'ginisang-pechay-tokwa': require('../../assets/images/dishes/ginisang-pechay-tokwa.jpg'),
  'arroz-caldo': require('../../assets/images/dishes/arroz-caldo.jpg'),
};

/**
 * Returns the custom user photo (if provided) or the static dish photo for a
 * recipe ID if available, or undefined so callers can fall back to the icon.
 */
export function getRecipeImage(
  recipeId: string,
  customImageUri?: string
): ImageSourcePropType | undefined {
  if (customImageUri) {
    return { uri: customImageUri };
  }
  return RECIPE_IMAGES[recipeId] ?? WIKIMEDIA_RECIPE_IMAGES[recipeId];
}
