"""Letters of a DNA change, written the way a VCF file writes them."""

import re

from app.science.genetic_code import reverse_complement

_DNA = re.compile(r"[ACGT]+")


def is_dna(letters: str) -> bool:
    return _DNA.fullmatch(letters) is not None


def trim_alleles(position: int, ref: str, alt: str) -> tuple[int, str, str]:
    """Remove the letters both sides share, but keep one when nothing else would be left.

    TCTT > TCT at position 100 says the same as CT > C at 101.
    """
    while len(ref) > 1 and len(alt) > 1 and ref[-1] == alt[-1]:
        ref, alt = ref[:-1], alt[:-1]
    while len(ref) > 1 and len(alt) > 1 and ref[0] == alt[0]:
        ref, alt, position = ref[1:], alt[1:], position + 1
    return position, ref, alt


def changed_letters(ref: str, alt: str, strand: int) -> tuple[str, str]:
    """Letters taken out and put in, in the direction the gene is read."""
    while ref and alt and ref[-1] == alt[-1]:
        ref, alt = ref[:-1], alt[:-1]
    while ref and alt and ref[0] == alt[0]:
        ref, alt = ref[1:], alt[1:]
    if strand == 1:
        return ref, alt
    return reverse_complement(ref), reverse_complement(alt)
