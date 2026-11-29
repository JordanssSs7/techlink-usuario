package com.techlink.service;

import com.techlink.dto.PostulacionResponse;
import com.techlink.exception.DatosInvalidosException;
import com.techlink.exception.ReglaNegocioException;
import com.techlink.model.Curso;
import com.techlink.model.Estudiante;
import com.techlink.model.Mentor;
import com.techlink.model.Postulacion;
import com.techlink.repository.CursoRepository;
import com.techlink.repository.EstudianteRepository;
import com.techlink.repository.MentorRepository;
import com.techlink.repository.PostulacionArchivoRepository;
import com.techlink.repository.PostulacionRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.mockito.Mockito;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.mock.web.MockMultipartFile;

import java.util.List;
import java.util.Optional;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

// Un mentor que ya lo es postula para dictar otro curso: tiene que elegir cursos nuevos y adjuntar la captura de sus notas.
class PostulacionCursosTest {

    private PostulacionRepository postulacionRepository;
    private CursoRepository cursoRepository;
    private MentorRepository mentorRepository;
    private PostulacionService servicio;

    private static Curso curso(int id, String nombre, boolean activo) {
        Curso c = new Curso();
        c.setId(id);
        c.setNombre(nombre);
        c.setActivo(activo);
        return c;
    }

    @BeforeEach
    void preparar() {
        EstudianteRepository estudianteRepository = Mockito.mock(EstudianteRepository.class);
        postulacionRepository = Mockito.mock(PostulacionRepository.class);
        cursoRepository = Mockito.mock(CursoRepository.class);
        mentorRepository = Mockito.mock(MentorRepository.class);
        servicio = new PostulacionService(estudianteRepository, postulacionRepository, Mockito.mock(PostulacionArchivoRepository.class),
                Mockito.mock(ApplicationEventPublisher.class), 4);
        servicio.setCursos(cursoRepository, mentorRepository);

        Estudiante estudiante = new Estudiante();
        estudiante.setId(7);
        estudiante.setCiclo(6);
        estudiante.setUsuario(PruebaSesiones.usuario(10, "Jordan", "Reyes", "jordan@tecsup.edu.pe"));
        when(estudianteRepository.findByUsuarioId(10)).thenReturn(Optional.of(estudiante));
        when(postulacionRepository.findFirstByEstudianteIdOrderByFechaEnvioDescIdDesc(7)).thenReturn(Optional.empty());
        when(postulacionRepository.saveAndFlush(any(Postulacion.class))).thenAnswer(i -> {
            Postulacion p = i.getArgument(0);
            p.setId(99);
            return p;
        });

        Curso bd = curso(2, "Base de Datos", true);
        Curso web = curso(4, "Desarrollo de Aplicaciones Web", true);
        Curso retirado = curso(9, "Curso retirado", false);
        when(cursoRepository.findAllById(any())).thenAnswer(i -> {
            Iterable<Integer> ids = i.getArgument(0);
            return List.of(bd, web, retirado).stream().filter(c -> {
                for (Integer id : ids) if (id.equals(c.getId())) return true;
                return false;
            }).toList();
        });

        Mentor mentor = new Mentor();
        mentor.getCursos().add(bd); // ya dicta Base de Datos
        when(mentorRepository.findByUsuarioId(10)).thenReturn(Optional.of(mentor));
    }

    private static MockMultipartFile captura() {
        return new MockMultipartFile("archivo", "notas.pdf", "application/pdf", ArchivoSubidoTest.PDF);
    }

    @Test
    void guardaLaPostulacionConLosCursosPedidos() {
        servicio.postularCursos(10, captura(), "Mis notas del curso", List.of(4));

        ArgumentCaptor<Postulacion> guardada = ArgumentCaptor.forClass(Postulacion.class);
        verify(postulacionRepository).saveAndFlush(guardada.capture());
        assertEquals(Postulacion.Estado.EN_REVISION, guardada.getValue().getEstado());
        assertEquals(1, guardada.getValue().getCursos().size());
        assertEquals("Desarrollo de Aplicaciones Web", guardada.getValue().getCursos().iterator().next().getNombre());
    }

    @Test
    void hayQueElegirAlMenosUnCurso() {
        for (List<Integer> vacio : new List[]{null, List.of()}) {
            DatosInvalidosException e = assertThrows(DatosInvalidosException.class, () -> servicio.postularCursos(10, captura(), null, vacio));
            assertTrue(e.getCampos().containsKey("cursoIds"));
        }
        verify(postulacionRepository, never()).saveAndFlush(any());
    }

    @Test
    void noPuedePedirUnCursoQueYaDicta() {
        DatosInvalidosException e = assertThrows(DatosInvalidosException.class, () -> servicio.postularCursos(10, captura(), null, List.of(2)));
        assertTrue(e.getCampos().get("cursoIds").contains("Ya dictas"));
    }

    @Test
    void noPuedePedirUnCursoQueNoExisteOEstaRetirado() {
        assertThrows(DatosInvalidosException.class, () -> servicio.postularCursos(10, captura(), null, List.of(4, 99)));
        assertThrows(DatosInvalidosException.class, () -> servicio.postularCursos(10, captura(), null, List.of(9)));
    }

    @Test
    void conUnaPostulacionEnRevisionNoPuedeEnviarOtra() {
        Postulacion enRevision = new Postulacion();
        enRevision.setId(50);
        enRevision.setEstado(Postulacion.Estado.EN_REVISION);
        enRevision.setNombreArchivo("anterior.pdf");
        when(postulacionRepository.findFirstByEstudianteIdOrderByFechaEnvioDescIdDesc(7)).thenReturn(Optional.of(enRevision));

        assertThrows(ReglaNegocioException.class, () -> servicio.postularCursos(10, captura(), null, List.of(4)));
        PostulacionResponse estado = servicio.estadoDeMentor(10);
        assertFalse(estado.puedePostular());
    }

    @Test
    void despuesDeUnRechazoPuedeVolverAPostular() {
        Postulacion rechazada = new Postulacion();
        rechazada.setId(50);
        rechazada.setEstado(Postulacion.Estado.RECHAZADA);
        rechazada.setNombreArchivo("anterior.pdf");
        rechazada.setMotivoRevision("La captura no se lee");
        when(postulacionRepository.findFirstByEstudianteIdOrderByFechaEnvioDescIdDesc(7)).thenReturn(Optional.of(rechazada));

        PostulacionResponse estado = servicio.estadoDeMentor(10);

        assertTrue(estado.puedePostular());
        assertEquals("La captura no se lee", estado.motivoRevision());
        assertEquals(Set.of(), Set.copyOf(estado.cursos()));
    }
}
