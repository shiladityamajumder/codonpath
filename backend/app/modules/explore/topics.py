"""The well-known conditions on the Explore page, chosen and described by us.

The summaries of diseases were compared with MedlinePlus Genetics on 31 December 2026. They say
what a condition is in one short sentence, not everything about it.
"""

# ruff: noqa: RUF001 - these texts are shown as they are, with real apostrophes

from typing import NamedTuple


class Choice(NamedTuple):
    medgen_id: str
    name: str
    summary: str


TOPICS: tuple[tuple[str, tuple[Choice, ...]], ...] = (
    (
        "Blood",
        (
            Choice(
                "C0002895", "Sickle cell disease", "Red blood cells can bend into a sickle shape."
            ),
            Choice("C0005283", "Beta thalassemia", "The body makes too little hemoglobin."),
            Choice("C0019069", "Hemophilia A", "Blood clots slowly, so bleeding lasts longer."),
            Choice("C0008533", "Hemophilia B", "The same kind of bleeding, through another gene."),
            Choice(
                "C1264039",
                "Von Willebrand disease type 1",
                "Bruises come easily and nosebleeds last long.",
            ),
        ),
    ),
    (
        "Heart",
        (
            Choice(
                "C0020445",
                "Familial hypercholesterolemia",
                "The blood holds far too much cholesterol.",
            ),
            Choice("C0007194", "Hypertrophic cardiomyopathy", "The heart muscle becomes thick."),
            Choice(
                "C0023976", "Long QT syndrome", "The heart takes longer to recharge between beats."
            ),
            Choice("C1142166", "Brugada syndrome", "The heart can lose its normal rhythm."),
        ),
    ),
    (
        "Lungs, liver and kidneys",
        (
            Choice("C0010674", "Cystic fibrosis", "Thick, sticky mucus builds up in the body."),
            Choice(
                "C0221757",
                "Alpha-1 antitrypsin deficiency",
                "It can damage the lungs and the liver.",
            ),
            Choice(
                "C0008780",
                "Primary ciliary dyskinesia",
                "The tiny hairs that clean the airways don’t work well.",
            ),
            Choice("C0019202", "Wilson disease", "Copper builds up in the liver and the brain."),
            Choice(
                "C3149841", "Polycystic kidney disease 1", "Fluid-filled cysts grow in the kidneys."
            ),
            Choice(
                "C4746986",
                "Alport syndrome",
                "The kidneys slowly stop working, often with hearing loss.",
            ),
        ),
    ),
    (
        "Inherited cancer risk",
        (
            Choice(
                "C2676676", "Breast and ovarian cancer, BRCA1", "A higher risk of both cancers."
            ),
            Choice(
                "C2675520",
                "Breast and ovarian cancer, BRCA2",
                "A second gene that raises the risk.",
            ),
            Choice(
                "C4552100", "Lynch syndrome", "A higher risk of bowel cancer and several others."
            ),
            Choice(
                "C2713442",
                "Familial adenomatous polyposis",
                "Many growths in the bowel, which can become cancer.",
            ),
            Choice(
                "C0085390",
                "Li-Fraumeni syndrome",
                "A higher risk of many cancers, often at a young age.",
            ),
            Choice("C0035335", "Retinoblastoma", "A rare eye cancer in young children."),
        ),
    ),
    (
        "Muscles and bones",
        (
            Choice(
                "C0013264",
                "Duchenne muscular dystrophy",
                "Muscles slowly become weaker, almost always in boys.",
            ),
            Choice(
                "C5848259",
                "Spinal muscular atrophy type 1",
                "Nerve cells that move the muscles are lost.",
            ),
            Choice("C0023931", "Osteogenesis imperfecta type I", "Bones break easily."),
            Choice("C0001080", "Achondroplasia", "The long bones of the arms and legs stay short."),
            Choice(
                "C0024796",
                "Marfan syndrome",
                "The tissue that supports the body is affected, from the eyes to the heart.",
            ),
        ),
    ),
    (
        "Brain and nerves",
        (
            Choice(
                "C0027831",
                "Neurofibromatosis type 1",
                "Tumors grow along nerves, and the skin has darker patches.",
            ),
            Choice(
                "C0035372",
                "Rett syndrome",
                "Early skills are lost again, such as speech and use of the hands.",
            ),
            Choice(
                "C0751122",
                "Dravet syndrome",
                "Severe epilepsy that starts in the first year of life.",
            ),
            Choice(
                "C0039373", "Tay-Sachs disease", "Nerve cells in the brain and spinal cord die."
            ),
            Choice(
                "C1843013", "Alzheimer’s disease 3", "A rare form that starts before the age of 65."
            ),
            Choice("C1862939", "ALS type 1", "Nerve cells that control movement die."),
        ),
    ),
    (
        "Eyes and ears",
        (
            Choice(
                "C0035334",
                "Retinitis pigmentosa",
                "Sight is slowly lost as cells in the retina break down.",
            ),
            Choice(
                "C1848634",
                "Usher syndrome type 2A",
                "Hearing loss from birth, and sight that fades later.",
            ),
            Choice("C1855465", "Stargardt disease", "The sharp center of sight fades."),
            Choice("C2673759", "Hearing loss 1A", "Hearing loss without any other signs."),
            Choice("C4551504", "Albinism", "Little or no color in the skin, hair and eyes."),
        ),
    ),
    (
        "Food and energy",
        (
            Choice(
                "C0031485",
                "Phenylketonuria (PKU)",
                "The body can’t break down one building block of protein.",
            ),
            Choice("C0016952", "Galactosemia", "The body can’t use a sugar found in milk."),
            Choice("C0220710", "MCAD deficiency", "Some fats can’t be turned into energy."),
            Choice(
                "C0024776",
                "Maple syrup urine disease",
                "Parts of protein aren’t used, and urine smells sweet.",
            ),
            Choice(
                "C3469186", "Hemochromatosis type 1", "The body takes in too much iron from food."
            ),
            Choice("C0002986", "Fabry disease", "A type of fat builds up in the cells."),
        ),
    ),
    (
        "Everyday traits",
        (
            Choice(
                "C1857231",
                "Milk as an adult",
                "The body keeps digesting milk sugar after childhood.",
            ),
            Choice("C1856895", "Blue eyes", "Whether eyes are blue or another color."),
            Choice("C4016260", "Red hair", "Red hair and fair skin."),
            Choice("C1861696", "Earwax type", "Whether earwax is wet or dry."),
            Choice("C1868398", "Tasting PTC", "Whether one bitter substance can be tasted."),
            Choice(
                "C2674838",
                "Alcohol sensitivity",
                "A strong reaction to alcohol, often with a red face.",
            ),
            Choice(
                "C2720293",
                "Malaria resistance",
                "Changes in red blood cells that protect against malaria.",
            ),
        ),
    ),
)
