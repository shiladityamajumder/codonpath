"""ClinVar: variants, what they are reported to do, and how sure the reporters are.

ClinVar publishes the same data in two shapes and we need both. The summary table has names, dates
and submitter counts. The VCF file keeps the conditions of germline and somatic results apart.

    files.py     download both, and cut them into pieces by chromosome region
    records.py   turn ClinVar's texts into our columns
    effects.py   combine our own calculation with ClinVar's name
    pieces.py    process one piece (runs in several processes at once)
    load.py      run everything, check it, and publish
"""

from loader.sources.clinvar.files import find
from loader.sources.clinvar.load import load

__all__ = ["find", "load"]
